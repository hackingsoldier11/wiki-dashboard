import React, { useState, useEffect } from 'react';
import {
  Search,
  TrendingUp,
  Image as ImageIcon,
  BarChart3,
  Info,
  ExternalLink,
  Users,
  Eye,
  Calendar,
  Layers
} from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import {
  getArticleSummary,
  getPageViews,
  getArticleImages,
  searchArticles,
  getStructuredData,
  getHighlights,
  detectSpikes,
  getRelatedNews,
  generateComparisonInsights
} from './WikipediaService';

function App() {
  const [searchQuery, setSearchQuery] = useState('Artificial Intelligence');
  const [data, setData] = useState(null);
  const [compareData, setCompareData] = useState(null);
  const [structured, setStructured] = useState(null);
  const [compareStructured, setCompareStructured] = useState(null);
  const [highlights, setHighlights] = useState([]);
  const [news, setNews] = useState([]);
  const [trend, setTrend] = useState(null);
  const [synthesis, setSynthesis] = useState(null);
  const [isComparing, setIsComparing] = useState(false);
  const [viewHistory, setViewHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [suggestions, setSuggestions] = useState([]);

  useEffect(() => {
    handleSearch('Artificial Intelligence');
  }, []);

  const handleSearch = async (title, forComparison = false) => {
    setLoading(true);
    setSuggestions([]);

    const summary = await getArticleSummary(title);
    if (summary) {
      const views = await getPageViews(title);
      const images = await getArticleImages(title);
      const structData = await getStructuredData(title);

      const processed = {
        ...summary,
        views,
        gallery: images
      };

      if (!forComparison) {
        setData(processed);
        setStructured(structData);
        setHighlights(getHighlights(summary.extract));
        setIsComparing(false);
        setCompareData(null);

        // New: News & Trend Correlation
        const detectedTrend = detectSpikes(views);
        setTrend(detectedTrend);
        const relatedNews = await getRelatedNews(title);
        setNews(relatedNews);
      } else {
        setCompareData(processed);
        setCompareStructured(structData);
        setIsComparing(true);
      }

      if (!viewHistory.includes(title)) {
        setViewHistory(prev => [title, ...prev.slice(0, 4)]);
      }
    }
    setLoading(false);
  };

  const prepareChartData = () => {
    if (!isComparing || !data || !compareData) return data?.views || [];

    // Merge views by date
    return data.views.map((item, idx) => ({
      date: item.date,
      viewsA: item.views,
      viewsB: compareData.views[idx]?.views || 0
    }));
  };

  const handleInputChange = async (e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (val.length > 2) {
      const results = await searchArticles(val);
      setSuggestions(results);
    } else {
      setSuggestions([]);
    }
  };

  return (
    <div className="dashboard-container">
      {/* Sidebar */}
      <aside className="sidebar glass">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
          <div style={{ background: 'var(--primary)', padding: '8px', borderRadius: '8px' }}>
            <Layers color="white" size={24} />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: '700' }}>WikiVortex</h2>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '24px' }}>
          Intelligence Dashboard
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <h3 className="stat-label">Recent Explorations</h3>
          {viewHistory.map((item, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="glass"
              style={{ padding: '12px', cursor: 'pointer', fontSize: '0.9rem' }}
              onClick={() => handleSearch(item)}
            >
              {item}
            </motion.div>
          ))}
        </div>
        <button
          className="btn btn-primary"
          style={{ width: '100%', marginTop: '12px' }}
          onClick={() => {
            const companion = prompt("Enter topic to compare with " + data?.title);
            if (companion) handleSearch(companion, true);
          }}
          disabled={!data}
        >
          Compare Mode
        </button>

        <div style={{ marginTop: 'auto' }}>
          <div className="glass" style={{ padding: '16px', borderRadius: '12px', background: 'rgba(99, 102, 241, 0.05)' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Powered by Wikimedia Foundations API</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        <section className="search-section">
          <div className="search-input-wrapper">
            <Search className="search-icon" size={20} />
            <input
              type="text"
              className="search-input"
              placeholder="Search anything on Wikipedia..."
              value={searchQuery}
              onChange={handleInputChange}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch(searchQuery)}
            />

            <AnimatePresence>
              {suggestions.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="glass"
                  style={{ position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100, marginTop: '8px', overflow: 'hidden' }}
                >
                  {suggestions.map((s, i) => (
                    <div
                      key={i}
                      className="suggestion-item"
                      style={{ padding: '12px 20px', cursor: 'pointer', borderBottom: '1px solid var(--border)' }}
                      onClick={() => {
                        setSearchQuery(s);
                        handleSearch(s);
                      }}
                    >
                      {s}
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <button className="btn btn-primary" onClick={() => handleSearch(searchQuery)}>
            Sync Data
          </button>
        </section>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flexGrow: 1 }}>
            <div className="loader">Syncing with Wiki Nodes...</div>
          </div>
        ) : data && (
          <>
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="hero-card glass"
            >
              <div className="hero-text">
                <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                  <span className="tag">{data.lang.toUpperCase()}</span>
                  <span className="tag">REFERENCE</span>
                </div>
                <h1>{data.title} {isComparing && <span style={{ color: 'var(--text-muted)' }}>vs {compareData?.title}</span>}</h1>
                <p className="hero-summary">{data.extract}</p>

                <div style={{ display: 'flex', gap: '16px' }}>
                  <button className="btn btn-primary" onClick={() => window.open(data.content_urls.desktop.page)}>
                    <ExternalLink size={18} style={{ marginRight: '8px', verticalAlign: 'middle' }} />
                    View Original
                  </button>
                  {isComparing && (
                    <button className="btn btn-outline" onClick={() => setIsComparing(false)}>
                      Exit Comparison
                    </button>
                  )}
                </div>
              </div>
              <div style={{ position: 'relative' }}>
                <img
                  src={data.thumbnail?.source || "https://images.unsplash.com/photo-1541963463532-d68292c34b19?w=800"}
                  className="featured-image"
                  alt={data.title}
                />
              </div>
            </motion.section>

            {isComparing && compareData && (
              <>
                <motion.section
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="hero-card glass comparison-card"
                >
                  <div className="hero-text">
                    <div className="compare-badge">COMPETING DATA</div>
                    <h1>{compareData.title}</h1>
                    <p className="hero-summary">{compareData.extract}</p>
                    <button className="btn btn-primary" onClick={() => window.open(compareData.content_urls.desktop.page)}>
                      View Original
                    </button>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <img src={compareData.thumbnail?.source} className="featured-image" />
                  </div>
                </motion.section>

                <section className="glass synthesis-card" style={{ padding: '24px' }}>
                  <h3 className="section-title"><Info size={20} color="var(--primary)" /> Synthesis Insight</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                    <div>
                      <h4 style={{ color: 'var(--primary)', marginBottom: '16px', fontSize: '0.9rem', textTransform: 'uppercase' }}>Key Similarities</h4>
                      {generateComparisonInsights(data, structured, compareData, compareStructured)?.similarities.map((s, i) => (
                        <div key={i} className="insight-item">
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--primary)', marginTop: '8px' }}></div>
                          <p>{s}</p>
                        </div>
                      ))}
                    </div>
                    <div>
                      <h4 style={{ color: 'var(--accent)', marginBottom: '16px', fontSize: '0.9rem', textTransform: 'uppercase' }}>Distinguishing Factors</h4>
                      {generateComparisonInsights(data, structured, compareData, compareStructured)?.differences.map((d, i) => (
                        <div key={i} className="insight-item">
                          <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--accent)', marginTop: '8px' }}></div>
                          <p>{d}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </>
            )}

            {!isComparing && (
              <>
                {trend?.isSpike && (
                  <motion.section
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass"
                    style={{ padding: '20px', borderLeft: '4px solid #ef4444' }}
                  >
                    <div className="trend-badge spike">
                      <TrendingUp size={14} /> ATTENTION: VOLATILITY SPIKE
                    </div>
                    <div style={{ marginTop: '12px' }}>
                      <p style={{ fontSize: '1.1rem' }}>
                        Interest in <b>{data.title}</b> is up <b>{trend.increase}%</b> compared to the 7-day average.
                        This usually indicates a major real-world event or breaking news.
                      </p>
                    </div>
                  </motion.section>
                )}

                <section className="glass" style={{ padding: '24px' }}>
                  <h3 className="section-title"><Users size={20} color="var(--primary)" /> Real-World Correlation</h3>
                  <div className="news-grid">
                    {news.map((item, i) => (
                      <div key={i} className="news-card">
                        <p style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: '700', marginBottom: '8px' }}>
                          POTENTIAL CORRELATION
                        </p>
                        <h4 style={{ marginBottom: '8px', fontSize: '0.95rem' }}>{item.title}</h4>
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
                          {item.snippet}...
                        </p>
                        <button
                          className="btn btn-outline"
                          style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                          onClick={() => window.open(item.url)}
                        >
                          Verify Source
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="glass" style={{ padding: '24px' }}>
                  <h3 className="section-title"><TrendingUp size={20} color="var(--primary)" /> Smart Highlights</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px' }}>
                    {highlights.map((h, i) => (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="highlight-box"
                      >
                        <p>{h}</p>
                      </motion.div>
                    ))}
                  </div>
                </section>
              </>
            )}

            <section className="glass" style={{ padding: '24px' }}>
              <h3 className="section-title"><Info size={20} color="var(--primary)" /> {isComparing ? 'Comparison Matrix' : 'Structured Data (Wikidata)'}</h3>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>{data.title}</th>
                    {isComparing && <th>{compareData?.title}</th>}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Identity</td>
                    <td>{data.title}</td>
                    {isComparing && <td style={{ color: 'var(--accent)' }}>{compareData?.title}</td>}
                  </tr>
                  <tr>
                    <td>Description</td>
                    <td>{structured?.description || 'N/A'}</td>
                    {isComparing && <td style={{ color: 'var(--accent)' }}>{compareStructured?.description || 'N/A'}</td>}
                  </tr>
                  {/* Render dynamic properties */}
                  {(structured?.properties || []).map((p, i) => (
                    <tr key={i}>
                      <td>{p.label}</td>
                      <td>{p.value}</td>
                      {isComparing && (
                        <td style={{ color: 'var(--accent)' }}>
                          {compareStructured?.properties.find(cp => cp.label === p.label)?.value || 'N/A'}
                        </td>
                      )}
                    </tr>
                  ))}
                  <tr>
                    <td>Historical Significance</td>
                    <td>Primary Node</td>
                    {isComparing && <td>Benchmark Node</td>}
                  </tr>
                </tbody>
              </table>
            </section>

            <div className="stats-grid">
              <div className="stat-card glass">
                <div className="stat-label"><Eye size={16} /> Last 24h Views</div>
                <div className="stat-value">{(data.views[data.views.length - 1]?.views || 0).toLocaleString()}</div>
              </div>
              <div className="stat-card glass">
                <div className="stat-label"><Users size={16} /> Total Readers (30d)</div>
                <div className="stat-value">
                  {data.views.reduce((acc, curr) => acc + curr.views, 0).toLocaleString()}
                </div>
              </div>
              <div className="stat-card glass">
                <div className="stat-label"><Calendar size={16} /> Last Edited</div>
                <div className="stat-value" style={{ fontSize: '1rem' }}>
                  {new Date(data.timestamp).toLocaleDateString()}
                </div>
              </div>
            </div>

            <section className="glass" style={{ padding: '24px' }}>
              <h3 className="analytics-title"><BarChart3 size={20} style={{ verticalAlign: 'middle', marginRight: '8px' }} /> Audience Engagement</h3>
              <div className="chart-wrapper">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.views}>
                    <defs>
                      <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${(value / 1000).toFixed(1)}k`} />
                    <Tooltip
                      contentStyle={{ background: '#1e293b', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                      itemStyle={{ color: '#fff' }}
                    />
                    <Area type="monotone" dataKey="views" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorViews)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="glass" style={{ padding: '24px' }}>
              <h3 className="analytics-title"><ImageIcon size={20} style={{ verticalAlign: 'middle', marginRight: '8px' }} /> Media Assets</h3>
              <div className="gallery-grid">
                {data.gallery.map((img, i) => (
                  <div key={i} className="gallery-item">
                    <img src={img} className="gallery-image" alt={`Gallery ${i}`} />
                  </div>
                ))}
                {data.gallery.length === 0 && (
                  <p style={{ color: 'var(--text-muted)' }}>No additional assets found in high resolution.</p>
                )}
              </div>
            </section>
          </>
        )}
      </main>

      <style>{`
        .suggestion-item:hover {
          background: rgba(99, 102, 241, 0.2);
        }
        .loader {
          font-size: 1.2rem;
          color: var(--primary);
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0% { opacity: 0.5; }
          50% { opacity: 1; }
          100% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}

export default App;
