import axios from 'axios';

const WIKI_API_URL = 'https://en.wikipedia.org/api/rest_v1';
const MEDIAWIKI_API_URL = 'https://en.wikipedia.org/w/api.php';
const WIKIDATA_API_URL = 'https://www.wikidata.org/w/api.php';

export const getArticleSummary = async (title) => {
    try {
        const response = await axios.get(`${WIKI_API_URL}/page/summary/${encodeURIComponent(title)}`);
        return response.data;
    } catch (error) {
        console.error("Error fetching article summary:", error);
        return null;
    }
};

export const getPageViews = async (title) => {
    try {
        // Get last 30 days
        const endDate = new Date().toISOString().split('T')[0].replace(/-/g, '') + '00';
        const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0].replace(/-/g, '') + '00';

        // Using wikimedia rest api for pageviews
        // Format: /metrics/pageviews/per-article/{project}/{access}/{agent}/{article}/{granularity}/{start}/{end}
        const response = await axios.get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/all-agents/${encodeURIComponent(title)}/daily/${startDate}/${endDate}`);
        return response.data.items.map(item => ({
            date: item.timestamp.substring(6, 8) + '/' + item.timestamp.substring(4, 6),
            views: item.views
        }));
    } catch (error) {
        console.error("Error fetching page views:", error);
        return [];
    }
};

export const getArticleImages = async (title) => {
    try {
        const response = await axios.get(MEDIAWIKI_API_URL, {
            params: {
                action: 'query',
                prop: 'pageimages|images',
                titles: title,
                pithumbsize: 500,
                format: 'json',
                origin: '*'
            }
        });

        const pages = response.data.query.pages;
        const pageId = Object.keys(pages)[0];
        const page = pages[pageId];

        const images = [];
        if (page.thumbnail) {
            images.push(page.thumbnail.source);
        }

        // We could fetch more images from page.images but it requires more calls to get their URLs
        return images;
    } catch (error) {
        console.error("Error fetching images:", error);
        return [];
    }
};

export const searchArticles = async (query) => {
    try {
        const response = await axios.get(MEDIAWIKI_API_URL, {
            params: {
                action: 'opensearch',
                search: query,
                limit: 5,
                format: 'json',
                origin: '*'
            }
        });
        return response.data[1]; // Array of titles
    } catch (error) {
        console.error("Error searching articles:", error);
        return [];
    }
};

export const getStructuredData = async (title) => {
    try {
        // 1. Get QID from Wikipedia
        const propRes = await axios.get(MEDIAWIKI_API_URL, {
            params: {
                action: 'query',
                prop: 'pageprops',
                titles: title,
                format: 'json',
                origin: '*'
            }
        });

        const pages = propRes.data.query.pages;
        const pageId = Object.keys(pages)[0];
        const qid = pages[pageId].pageprops?.wikibase_item;

        if (!qid) return null;

        // 2. Get details from Wikidata
        const wdRes = await axios.get(WIKIDATA_API_URL, {
            params: {
                action: 'wbgetentities',
                ids: qid,
                languages: 'en',
                format: 'json',
                origin: '*'
            }
        });

        const entity = wdRes.data.entities[qid];
        const claims = entity.claims;

        // Mapping common property IDs to labels
        const propMap = {
            'P31': 'Instance of',
            'P856': 'Official website',
            'P112': 'Founder',
            'P571': 'Inception/Date',
            'P2141': 'GitHub repository',
            'P4031': 'Coordinates',
            'P1082': 'Population',
            'P2576': 'Area',
            'P21': 'Gender',
            'P19': 'Place of birth'
        };

        const properties = [];
        for (const [id, label] of Object.entries(propMap)) {
            if (claims[id]) {
                // Attempt to get a value (this is simplified as Wikidata structure is complex)
                const claim = claims[id][0];
                let value = 'N/A';

                if (claim.mainsnak.datavalue) {
                    const dv = claim.mainsnak.datavalue;
                    if (dv.type === 'string') value = dv.value;
                    else if (dv.type === 'wikibase-entityid') value = dv.value.id; // Usually requires another label fetch, but we'll show ID for now or skip
                    else if (dv.type === 'time') value = dv.value.time.substring(1, 11);
                }

                if (value !== 'N/A') {
                    properties.push({ label, value });
                }
            }
        }

        return {
            description: entity.descriptions?.en?.value,
            aliases: entity.aliases?.en?.map(a => a.value) || [],
            properties: properties
        };
    } catch (error) {
        console.error("Error fetching Wikidata:", error);
        return null;
    }
};

export const getHighlights = (summaryText) => {
    if (!summaryText) return [];
    // Simple extraction of key sentences or terms (highlights)
    const sentences = summaryText.split('. ');
    return sentences.slice(0, 3).map(s => s.trim() + '.');
};

export const detectSpikes = (views) => {
    if (!views || views.length < 7) return null;
    const recent = views[views.length - 1].views;
    const average = views.slice(-7, -1).reduce((acc, curr) => acc + curr.views, 0) / 6;

    if (recent > average * 1.3) {
        const percentage = (((recent - average) / average) * 100).toFixed(1);
        return {
            isSpike: true,
            increase: percentage,
            severity: recent > average * 2 ? 'High' : 'Moderate'
        };
    }
    return { isSpike: false };
};

export const getRelatedNews = async (title) => {
    try {
        // Fetching related search queries that represent "In the news" context
        const response = await axios.get(MEDIAWIKI_API_URL, {
            params: {
                action: 'query',
                list: 'search',
                srsearch: title + ' 2024 2025',
                srlimit: 3,
                format: 'json',
                origin: '*'
            }
        });

        return response.data.query.search.map(item => ({
            title: item.title,
            snippet: item.snippet.replace(/<span class="searchmatch">/g, '').replace(/<\/span>/g, ''),
            date: "RECENT EVENT",
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title)}`
        }));
    } catch (error) {
        console.error("Error fetching news correlation:", error);
        return [];
    }
};

export const generateComparisonInsights = (dataA, structA, dataB, structB) => {
    if (!dataA || !dataB) return null;

    const insights = {
        similarities: [],
        differences: []
    };

    // 1. Analyze Categories/Description
    if (structA?.description && structB?.description) {
        const descA = structA.description.toLowerCase();
        const descB = structB.description.toLowerCase();

        // Find common words (very simple overlap check)
        const wordsA = new Set(descA.split(' '));
        const wordsB = descB.split(' ').filter(w => wordsA.has(w) && w.length > 4);

        if (wordsB.length > 0) {
            insights.similarities.push(`Both are identified within the domain of ${wordsB.slice(0, 2).join(' ')}.`);
        }
    }

    // 2. Analyze Wikidata Properties
    const propMapA = new Map(structA?.properties.map(p => [p.label, p.value]));
    const propMapB = new Map(structB?.properties.map(p => [p.label, p.value]));

    structA?.properties.forEach(p => {
        if (propMapB.has(p.label)) {
            const valB = propMapB.get(p.label);
            if (p.value === valB) {
                insights.similarities.push(`Shared property: ${p.label} (${p.value}).`);
            } else {
                insights.differences.push(`${p.label}: ${dataA.title} is "${p.value}", while ${dataB.title} is "${valB}".`);
            }
        }
    });

    // 3. Analyze Popularity
    const viewsA = dataA.views.reduce((acc, curr) => acc + curr.views, 0);
    const viewsB = dataB.views.reduce((acc, curr) => acc + curr.views, 0);

    if (Math.abs(viewsA - viewsB) / Math.max(viewsA, viewsB) < 0.2) {
        insights.similarities.push("Both topics hold a similar level of current public interest.");
    } else {
        const leader = viewsA > viewsB ? dataA.title : dataB.title;
        insights.differences.push(`${leader} commands a significantly higher audience reach (+${Math.abs(((viewsA - viewsB) / Math.min(viewsA, viewsB)) * 100).toFixed(0)}%).`);
    }

    return insights;
};
