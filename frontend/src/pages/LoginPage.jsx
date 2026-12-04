import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, ArrowRight, Bus, GraduationCap, ShieldCheck, MapPin, Clock, CheckCircle2 } from 'lucide-react';
import { cn } from '../services/utils';

const LoginPage = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        const result = await login(username, password);

        if (!result.success) {
            setError(result.message);
        }
        setLoading(false);
    };

    const demoAccounts = [
        { username: 'student1', password: 'password123', role: 'Student', icon: <GraduationCap size={20} /> },
        { username: 'driver1', password: 'password123', role: 'Driver', icon: <Bus size={20} /> },
        { username: 'admin', password: 'password123', role: 'Admin', icon: <ShieldCheck size={20} /> }
    ];

    const fillDemo = (account) => {
        setUsername(account.username);
        setPassword(account.password);
        setError('');
    };

    return (
        <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 p-4 font-sans selection:bg-blue-100">
            <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="w-full max-w-4xl overflow-hidden rounded-xl flex bg-white shadow-sm border border-slate-200"
            >
                {/* Left Side - Transit Operations Overview */}
                <div className="hidden md:flex w-5/12 flex-col justify-between p-8 bg-slate-50 border-r border-slate-200">
                    <div>
                        <div className="h-11 w-11 rounded-lg bg-blue-600 flex items-center justify-center mb-6">
                            <Bus className="text-white h-5 w-5" />
                        </div>
                        <h2 className="text-2xl font-semibold tracking-tight text-slate-900 mb-2">
                            College Bus Tracker
                        </h2>
                        <p className="text-sm text-slate-600 leading-relaxed">
                            Live fleet telemetry, stop-level ETAs, and daily boarding attendance for campus transit.
                        </p>
                    </div>

                    <div className="space-y-3 pt-8 border-t border-slate-200">
                        {[
                            { icon: <MapPin size={16} className="text-blue-600 shrink-0" />, title: 'Live route tracking', desc: 'Real-time bus positions and stop verification' },
                            { icon: <Clock size={16} className="text-blue-600 shrink-0" />, title: 'Dynamic stop ETAs', desc: 'Arrival estimates across all campus routes' },
                            { icon: <CheckCircle2 size={16} className="text-blue-600 shrink-0" />, title: 'Attendance lock', desc: 'Automated boarding cutoff before bus arrival' },
                        ].map((item) => (
                            <div key={item.title} className="flex items-start gap-3 p-3 rounded-lg bg-white border border-slate-200">
                                <div className="mt-0.5">{item.icon}</div>
                                <div>
                                    <div className="text-sm font-medium text-slate-900">{item.title}</div>
                                    <div className="text-xs text-slate-500">{item.desc}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right Side - Form */}
                <div className="w-full md:w-7/12 p-8 md:p-10 flex flex-col justify-center bg-white">
                    <div>
                        <div className="mb-7">
                            <h1 className="text-2xl font-semibold text-slate-900 mb-1">Sign in</h1>
                            <p className="text-sm text-slate-500">Access your route, attendance, or fleet console</p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="space-y-1.5">
                                <label className="text-sm font-medium text-slate-700">Username</label>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        className="w-full h-11 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 transition-colors duration-150"
                                        placeholder="student1, driver1, admin"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex justify-between items-center">
                                    <label className="text-sm font-medium text-slate-700">Password</label>
                                    <span className="text-xs text-slate-400">Reset via admin</span>
                                </div>
                                <div className="relative">
                                    <input
                                        type={isPasswordVisible ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full h-11 rounded-lg border border-slate-200 bg-white px-3.5 py-2 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/15 focus:border-blue-600 transition-colors duration-150"
                                        placeholder="••••••••"
                                        required
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setIsPasswordVisible(!isPasswordVisible)}
                                        aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 transition-colors duration-150"
                                    >
                                        {isPasswordVisible ? <EyeOff size={16} /> : <Eye size={16} />}
                                    </button>
                                </div>
                            </div>

                            <AnimatePresence>
                                {error && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm font-medium"
                                    >
                                        {error}
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            <button
                                type="submit"
                                disabled={loading}
                                className={cn(
                                    "w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm transition-colors duration-150 flex items-center justify-center gap-2",
                                    loading && "opacity-70 cursor-not-allowed"
                                )}
                            >
                                <span>{loading ? "Signing in..." : "Sign in"}</span>
                                {!loading && <ArrowRight size={16} />}
                            </button>
                        </form>

                        <div className="relative my-7">
                            <div className="absolute inset-0 flex items-center">
                                <div className="w-full border-t border-slate-200"></div>
                            </div>
                            <div className="relative flex justify-center text-xs">
                                <span className="px-3 bg-white text-slate-500 font-medium">Quick role login</span>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                            {demoAccounts.map((account) => (
                                <button
                                    key={account.role}
                                    type="button"
                                    onClick={() => fillDemo(account)}
                                    className="group flex flex-col items-center gap-1.5 p-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white hover:border-blue-600 transition-colors duration-150"
                                >
                                    <div className="text-slate-600 group-hover:text-blue-600 transition-colors duration-150">
                                        {account.icon}
                                    </div>
                                    <span className="text-xs font-medium text-slate-700">{account.role}</span>
                                </button>
                            ))}
                        </div>

                        <div className="mt-7 pt-5 border-t border-slate-200 text-center">
                            <p className="text-xs text-slate-400">
                                © 2026 College Bus Tracker
                            </p>
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};

export default LoginPage;
