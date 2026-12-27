(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    if (root) root.CampusAISafeUrl = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
    function normalize(value) {
        if (typeof value !== "string" || !value.trim()) return null;
        if (/^https:\/\/[^/?#]*@/i.test(value.trim())) return null;
        try {
            const url = new URL(value);
            if (url.protocol !== "https:" || !url.hostname || url.username || url.password) return null;
            return url.href;
        } catch {
            return null;
        }
    }
    return Object.freeze({ normalize });
});
