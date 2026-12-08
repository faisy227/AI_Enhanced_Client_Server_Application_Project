const queries = require("./data/evaluation-queries.json");
const k = 3;

async function evaluate(route, test) {
    const params = new URLSearchParams({ q: test.query });
    const start = performance.now();
    const response = await fetch(`http://localhost:8000/api/${route}?${params}`);

    if(!response.ok) {
        throw new Error(`${route} returned HTTP ${response.status} for "${test.query}"`);
    }

    const { data } = await response.json();
    const latencyMs = performance.now() - start;
    const returnedIds = data.slice(0, k).map(item => item.id);
    const hits = returnedIds.filter(id => test.expectedIds.includes(id)).length;

    return {
        returnedIds,
        precision: hits / k,
        recall: hits / test.expectedIds.length,
        latencyMs,
    };
}

async function main() {
    for(const route of ["smart-search"]) {
        const results = [];

        for (const test of queries) {
            if(results.length > 0) {
                await new Promise(resolve => setTimeout(resolve, 65_000));
            }

            const result = await evaluate(route, test);
            results.push(result);
            console.log(route, test.query, "->", result.returnedIds);
        }

        const average = field => results.reduce((sum, result) => sum + result[field], 0) / results.length;

        console.table([{
            route,
            queries: results.length,
            "Relevant out of 3": average("precision").toFixed(3),
            "Expected matches found": average("recall").toFixed(3),
            "Avg. time (ms)": average("latencyMs").toFixed(1),
        }]);
    }
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
});