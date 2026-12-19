/**
 * Date/Time utilities (Asia/Kolkata IST)
 * Prevents UTC midnight rollover mismatches between 00:00 and 05:30 IST.
 */

function getLocalDateIST(date = new Date()) {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(date);
}

module.exports = {
    getLocalDateIST
};
