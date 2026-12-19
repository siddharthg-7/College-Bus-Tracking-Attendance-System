/**
 * RouteLock Sustainability Intelligence Engine
 * Unifies:
 *  1. Passenger Demand Intelligence (per-route & stop demand estimation)
 *  2. Boarding Probability Intelligence (expected boarders from confirmation & trust history)
 *  3. Sustainable Fleet Recommendations (capacity matching + estimated fuel/CO2 impact)
 *  4. Grounded Natural-Language Brief via Groq / Gemini (with deterministic fallback)
 */

const axios = require('axios');
const { getInstance } = require('./database.service');
const { getLocalDateIST } = require('../utils/date');

const STANDARD_BUS_CAPACITY = 50;
// Average diesel bus fuel burn ~0.28 L/km vs smaller shuttle ~0.16 L/km; ~2.68 kg CO2 per liter diesel
const FUEL_SAVING_PER_KM_DOWNSIZE = 0.12;
const CO2_KG_PER_LITER = 2.68;

class SustainabilityIntelligenceService {
    constructor() {
        this.db = getInstance();
    }

    /**
     * Compute per-route demand, boarding probability, capacity utilization, and eco recommendations.
     */
    computeRouteIntelligence() {
        const today = getLocalDateIST();

        const routes = this.db.query(
            `SELECT r.id, r.name,
                    b.id as bus_id, b.bus_number, b.status as bus_status,
                    COALESCE(SUM(s.distance_from_previous), 12) as route_km
             FROM routes r
             LEFT JOIN buses b ON b.route_id = r.id
             LEFT JOIN stops s ON s.route_id = r.id
             WHERE r.is_active = 1
             GROUP BY r.id, r.name, b.id, b.bus_number, b.status
             ORDER BY r.id`
        );

        const routeInsights = routes.map((route) => {
            const assignedRow = this.db.queryOne(
                `SELECT COUNT(DISTINCT ss.student_id) as cnt
                 FROM student_stops ss
                 JOIN stops s ON ss.stop_id = s.id
                 WHERE s.route_id = ?`,
                [route.id]
            );
            const assignedStudents = assignedRow?.cnt || 0;

            const todayRow = this.db.queryOne(
                `SELECT
                    COUNT(*) as total_marked,
                    SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as confirmed_present
                 FROM attendance a
                 JOIN stops s ON a.stop_id = s.id
                 WHERE s.route_id = ? AND a.date = ?`,
                [route.id, today]
            );
            const confirmedToday = todayRow?.confirmed_present || 0;

            // Historical boarding reliability from attendance + attendance_trust_logs
            const trustRow = this.db.queryOne(
                `SELECT AVG(atl.trust_score) as avg_trust,
                        SUM(CASE WHEN atl.verdict = 'flagged' THEN 1 ELSE 0 END) as flagged_cnt
                 FROM attendance_trust_logs atl
                 JOIN stops s ON atl.stop_id = s.id
                 WHERE s.route_id = ?`,
                [route.id]
            );
            const avgTrust = trustRow?.avg_trust ? Number(trustRow.avg_trust) : 88;
            const boardingProbability = Math.max(0.55, Math.min(0.98, avgTrust / 100));

            // Historical route attendance ratio (fallback 0.72 baseline campus ridership if sparse)
            const histRow = this.db.queryOne(
                `SELECT COUNT(*) as total,
                        SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_cnt
                 FROM attendance a
                 JOIN stops s ON a.stop_id = s.id
                 WHERE s.route_id = ?`,
                [route.id]
            );
            const histRatio = histRow?.total >= 5
                ? (histRow.present_cnt / histRow.total)
                : 0.72;

            const baseDemand = Math.max(
                confirmedToday,
                Math.round(assignedStudents * histRatio)
            );
            const predictedDemand = Math.min(assignedStudents || baseDemand, baseDemand);
            const expectedBoarders = Math.round(predictedDemand * boardingProbability);
            const predictedNoShows = Math.max(0, predictedDemand - expectedBoarders);
            const utilizationPct = Math.min(
                100,
                Math.round((expectedBoarders / STANDARD_BUS_CAPACITY) * 100)
            );

            let recommendedVehicle = 'Retain 50-seat Bus';
            let actionType = 'retain';
            let estFuelSavedL = 0;

            if (expectedBoarders === 0) {
                recommendedVehicle = 'Hold / On-Demand Only';
                actionType = 'hold';
                estFuelSavedL = Number(((route.route_km || 12) * 0.28).toFixed(2));
            } else if (expectedBoarders <= 22) {
                recommendedVehicle = 'Assign 25-seat Shuttle';
                actionType = 'downsize';
                estFuelSavedL = Number(((route.route_km || 12) * FUEL_SAVING_PER_KM_DOWNSIZE).toFixed(2));
            } else if (expectedBoarders <= 34) {
                recommendedVehicle = 'Assign 35-seat Midi Bus';
                actionType = 'downsize';
                estFuelSavedL = Number(((route.route_km || 12) * (FUEL_SAVING_PER_KM_DOWNSIZE * 0.6)).toFixed(2));
            }

            const estCo2SavedKg = Number((estFuelSavedL * CO2_KG_PER_LITER).toFixed(2));

            return {
                routeId: route.id,
                routeName: route.name,
                busId: route.bus_id,
                busNumber: route.bus_number || 'Unassigned',
                busStatus: route.bus_status || 'idle',
                routeKm: Number((route.route_km || 12).toFixed(1)),
                assignedStudents,
                confirmedToday,
                predictedDemand,
                expectedBoarders,
                predictedNoShows,
                boardingProbabilityPct: Math.round(boardingProbability * 100),
                capacity: STANDARD_BUS_CAPACITY,
                utilizationPct,
                recommendedVehicle,
                actionType,
                estFuelSavedL,
                estCo2SavedKg
            };
        });

        const summary = {
            totalPredictedDemand: routeInsights.reduce((s, r) => s + r.predictedDemand, 0),
            totalExpectedBoarders: routeInsights.reduce((s, r) => s + r.expectedBoarders, 0),
            totalPredictedNoShows: routeInsights.reduce((s, r) => s + r.predictedNoShows, 0),
            downsizeCandidates: routeInsights.filter((r) => r.actionType !== 'retain').length,
            totalEstFuelSavedL: Number(routeInsights.reduce((s, r) => s + r.estFuelSavedL, 0).toFixed(2)),
            totalEstCo2SavedKg: Number(routeInsights.reduce((s, r) => s + r.estCo2SavedKg, 0).toFixed(2))
        };

        const approvedRow = this.db.queryOne(
            `SELECT COUNT(*) as approved_count
             FROM logs
             WHERE event_type = 'sustainability_approved'`
        );
        const esgLedger = {
            approvedActionsCount: approvedRow?.approved_count || 0,
            projectedSemesterCo2Kg: Number((summary.totalEstCo2SavedKg * 90).toFixed(1)),
            projectedSemesterFuelL: Number((summary.totalEstFuelSavedL * 90).toFixed(1))
        };

        return { summary, routes: routeInsights, esgLedger };
    }

    /**
     * Generate a grounded executive sustainability brief using Groq (primary), Gemini (fallback), or deterministic text.
     */
    async generateAIBrief(intelligence) {
        const { summary, routes } = intelligence;
        const topActionable = routes
            .filter((r) => r.actionType !== 'retain')
            .slice(0, 3)
            .map((r) => `${r.routeName} (${r.busNumber}): ${r.expectedBoarders}/${r.capacity} expected -> ${r.recommendedVehicle} (~${r.estCo2SavedKg} kg CO2 saved)`)
            .join('; ');

        const deterministicBrief =
            `Predicted ${summary.totalExpectedBoarders} boarding passengers across ${routes.length} routes ` +
            `(${summary.totalPredictedNoShows} predicted no-shows). ` +
            `${summary.downsizeCandidates} route(s) are candidates for smaller shuttle allocation, with an estimated ` +
            `${summary.totalEstFuelSavedL} L fuel and ${summary.totalEstCo2SavedKg} kg CO2 reduction potential per trip.`;

        const prompt =
            `You are the RouteLock Sustainable Campus Mobility advisor. Write a crisp 2-sentence operational recommendation for the transport admin using ONLY these verified numbers (do not invent any numbers):\n` +
            `Total expected boarders: ${summary.totalExpectedBoarders}, Predicted no-shows: ${summary.totalPredictedNoShows}, Downsize candidates: ${summary.downsizeCandidates}/${routes.length}, Est fuel savings: ${summary.totalEstFuelSavedL} L, Est CO2 savings: ${summary.totalEstCo2SavedKg} kg.\n` +
            `Top routes: ${topActionable || 'All routes operating at balanced capacity.'}`;

        // 1. Try Groq API
        if (process.env.GROQ_API_KEY) {
            try {
                const res = await axios.post(
                    'https://api.groq.com/openai/v1/chat/completions',
                    {
                        model: 'llama-3.1-8b-instant',
                        messages: [{ role: 'user', content: prompt }],
                        temperature: 0.2,
                        max_tokens: 140
                    },
                    {
                        headers: {
                            Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
                            'Content-Type': 'application/json'
                        },
                        timeout: 5000
                    }
                );
                const text = res.data?.choices?.[0]?.message?.content?.trim();
                if (text) return { text, provider: 'groq' };
            } catch {
                // Fall through to Gemini
            }
        }

        // 2. Try Gemini API
        if (process.env.GEMINI_API_KEY) {
            try {
                const res = await axios.post(
                    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
                    {
                        contents: [{ parts: [{ text: prompt }] }],
                        generationConfig: { temperature: 0.2, maxOutputTokens: 140 }
                    },
                    { timeout: 5000 }
                );
                const text = res.data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
                if (text) return { text, provider: 'gemini' };
            } catch {
                // Fall through to deterministic summary
            }
        }

        return { text: deterministicBrief, provider: 'deterministic' };
    }

    async getFullIntelligenceReport() {
        const intelligence = this.computeRouteIntelligence();
        const aiBrief = await this.generateAIBrief(intelligence);
        return {
            ...intelligence,
            aiBrief
        };
    }

    recordRecommendationDecision(routeId, recommendation, decision, adminId) {
        const eventType = decision === 'approved' ? 'sustainability_approved' : 'sustainability_dismissed';
        this.db.execute(
            `INSERT INTO logs (event_type, description, metadata)
             VALUES (?, ?, ?)`,
            [
                eventType,
                `Admin ${decision} fleet allocation for ${routeId}: ${recommendation}`,
                JSON.stringify({ routeId, recommendation, decision, adminId })
            ]
        );
    }
}

module.exports = new SustainabilityIntelligenceService();
