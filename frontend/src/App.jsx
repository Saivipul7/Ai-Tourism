import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  Compass,
  Heart,
  Leaf,
  LoaderCircle,
  MapPin,
  Menu,
  MessageCircle,
  Mountain,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Wallet,
  X,
} from "lucide-react";
import {
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { Link, NavLink, Route, Routes, useNavigate, useSearchParams } from "react-router-dom";
import api, { errorMessage, getResults } from "./api";

const money = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;

function App() {
  const [destinations, setDestinations] = useState([]);
  const [businesses, setBusinesses] = useState([]);
  const [trips, setTrips] = useState([]);
  const [user, setUser] = useState(() => localStorage.getItem("tripwise-user") || "");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const loadTrips = useCallback(async () => {
    if (!localStorage.getItem("tripwise-access")) {
      setTrips([]);
      return;
    }
    try {
      const { data } = await api.get("/trips/");
      setTrips(getResults(data));
    } catch {
      setTrips([]);
    }
  }, []);

  useEffect(() => {
    Promise.all([api.get("/destinations/"), api.get("/businesses/")])
      .then(([destinationResponse, businessResponse]) => {
        setDestinations(getResults(destinationResponse.data));
        setBusinesses(getResults(businessResponse.data));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips, user]);

  const onAuthenticated = (profile) => {
    localStorage.setItem("tripwise-access", profile.access);
    localStorage.setItem("tripwise-refresh", profile.refresh);
    localStorage.setItem("tripwise-user", profile.user?.username || profile.username || "traveler");
    setUser(profile.user?.username || profile.username || "traveler");
    setAuthOpen(false);
  };

  const signOut = () => {
    localStorage.removeItem("tripwise-access");
    localStorage.removeItem("tripwise-refresh");
    localStorage.removeItem("tripwise-user");
    setUser("");
    setTrips([]);
    navigate("/");
  };

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/" aria-label="PackYourBags home">
          <span className="brand-mark"><Compass size={21} strokeWidth={2.2} /></span>
        <span>PackYourBags</span>
        </Link>
        <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <nav className={`main-nav ${menuOpen ? "is-open" : ""}`}>
          <NavLink to="/explore" onClick={() => setMenuOpen(false)}>Explore</NavLink>
          <NavLink to="/planner" onClick={() => setMenuOpen(false)}>Trip planner</NavLink>
          <NavLink to="/businesses" onClick={() => setMenuOpen(false)}>Local finds</NavLink>
          {user && <NavLink to="/trips" onClick={() => setMenuOpen(false)}>My trips</NavLink>}
        </nav>
        <div className="header-actions">
          <Link to="/assistant" className="icon-link" aria-label="Travel assistant"><MessageCircle size={19} /></Link>
          {user ? (
            <div className="user-menu">
              <button className="avatar-button" onClick={signOut} title="Sign out">
                <span className="avatar">{user.slice(0, 1).toUpperCase()}</span>
                <span className="user-label">{user}</span>
                <ChevronDown size={14} />
              </button>
            </div>
          ) : (
            <button className="button button-dark button-small" onClick={() => setAuthOpen(true)}>Sign in <ArrowUpRight size={15} /></button>
          )}
        </div>
      </header>

      <main>
        <Routes>
          <Route path="/" element={<HomePage destinations={destinations} />} />
          <Route path="/explore" element={<ExplorePage destinations={destinations} />} />
          <Route path="/planner" element={<PlannerPage destinations={destinations} user={user} onSignIn={() => setAuthOpen(true)} onSaved={loadTrips} />} />
          <Route path="/trips" element={<TripsPage trips={trips} onRefresh={loadTrips} onSignIn={() => setAuthOpen(true)} />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/businesses" element={<BusinessesPage businesses={businesses} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <footer className="site-footer">
        <Link className="brand footer-brand" to="/"><span className="brand-mark"><Compass size={19} /></span><span>PackYourBags</span></Link>
        <p>Go a little further. Feel a little more.</p>
        <span>Made for the way you travel <Heart size={14} fill="currentColor" /></span>
      </footer>
      {authOpen && <AuthDialog initialMode={authMode} setMode={setAuthMode} onClose={() => setAuthOpen(false)} onAuthenticated={onAuthenticated} />}
    </div>
  );
}

function HomePage({ destinations }) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const featured = destinations.slice(0, 4);
  const submitSearch = (event) => {
    event.preventDefault();
    navigate(`/explore${query ? `?search=${encodeURIComponent(query)}` : ""}`);
  };

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT STORY STARTS HERE</div>
          <h1>Travel that<br />feels like <em>you.</em></h1>
          <p className="hero-subtitle">Less scrolling. More soul-stirring places. Plan a trip that fits your pace, your people, and your kind of wonder.</p>
          <div className="hero-ctas">
            <Link to="/planner" className="button button-dark">Plan my trip <ArrowRight size={17} /></Link>
            <Link to="/explore" className="button button-text">Find your somewhere <ArrowDownRight size={16} /></Link>
          </div>
          <div className="traveler-proof">
            <div className="avatar-stack"><span>R</span><span>A</span><span>S</span><span>+</span></div>
            <div><div className="proof-stars"><Star size={12} fill="currentColor" /><Star size={12} fill="currentColor" /><Star size={12} fill="currentColor" /><Star size={12} fill="currentColor" /><Star size={12} fill="currentColor" /></div><small>Made for curious travellers</small></div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-photo">
            <div className="hero-photo-label"><MapPin size={14} /> Himachal Pradesh, India</div>
          </div>
          <div className="hero-note"><span className="note-icon"><Sparkles size={17} /></span><div><strong>Your trip, your rhythm</strong><small>Thoughtfully planned around you</small></div></div>
          <div className="photo-caption"><span>01 / 06</span><i /> FIND YOUR OWN WAY</div>
          <span className="hero-stamp">GO<br />SLOW</span>
        </div>
      </section>

      <section className="search-strip">
        <form className="search-form" onSubmit={submitSearch}>
          <label><span className="field-icon"><MapPin size={18} /></span><span className="search-copy"><small>WHERE TO?</small><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Destination, city or vibe" /></span></label>
          <span className="search-divider" />
          <div className="search-hint"><CalendarDays size={18} /><span><small>WHENEVER YOU’RE READY</small><strong>Anytime is a good time</strong></span></div>
          <button className="search-button" type="submit" aria-label="Search destinations"><Search size={20} /></button>
        </form>
        <div className="search-side-note"><span className="scribble-arrow">↗</span><span>Somewhere new<br />is closer than you think.</span></div>
      </section>

      <RecommendationSection />

      <section className="section-block">
        <div className="section-heading">
          <div><div className="eyebrow">A GOOD PLACE TO BEGIN</div><h2>Places with a pulse.</h2><p>Handpicked corners of India, each with a little something of their own.</p></div>
          <Link to="/explore" className="button button-outline">All destinations <ArrowRight size={16} /></Link>
        </div>
        <div className="destination-grid">
          {featured.map((destination, index) => <DestinationCard key={destination.id} destination={destination} index={index} />)}
          {!featured.length && <LoadingCards />}
        </div>
      </section>

      <section className="planner-banner">
        <div className="banner-art"><div className="banner-sun" /><div className="banner-hill hill-one" /><div className="banner-hill hill-two" /><div className="banner-tree">✳</div></div>
        <div className="banner-content"><div className="eyebrow light-eyebrow">A LITTLE HELP FROM YOUR TRAVEL BRAIN</div><h2>Your kind of trip.<br /><em>Figured out.</em></h2><p>Tell us what you love, how long you have, and what you want to spend. We’ll shape a trip around it.</p><Link to="/planner" className="button button-light">Meet your trip planner <ArrowRight size={16} /></Link></div>
        <div className="banner-tag"><Sparkles size={15} /> SMART TRIP PLANNER</div>
      </section>

      <section className="values-row">
        <div><span className="value-icon"><Compass size={19} /></span><div><strong>Made for you</strong><p>Trips shaped around your interests, not the other way round.</p></div></div>
        <div><span className="value-icon"><Wallet size={19} /></span><div><strong>Budget, in balance</strong><p>Know what it might cost before you hit the road.</p></div></div>
        <div><span className="value-icon"><Leaf size={19} /></span><div><strong>Travel a little lighter</strong><p>Find local favourites and leave room for the unexpected.</p></div></div>
      </section>
    </>
  );
}

function RecommendationSection() {
  const [form, setForm] = useState({
    starting_location: "",
    budget: 6000,
    days: 3,
    travelers: 1,
    interests: ["Mountains", "Adventure", "Photography"],
  });
  const [recommendations, setRecommendations] = useState([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const interests = ["Mountains", "Adventure", "Photography", "Nature", "Culture", "Food", "Beaches", "Wellness"];

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const toggleInterest = (interest) => {
    update(
      "interests",
      form.interests.includes(interest)
        ? form.interests.filter((item) => item !== interest)
        : [...form.interests, interest],
    );
  };

  const findRecommendations = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    setHasSearched(true);
    try {
      const { data } = await api.get("/destinations/recommendations/", {
        params: {
          ...form,
          budget: Number(form.budget),
          days: Number(form.days),
          travelers: Number(form.travelers),
          interests: form.interests.join(","),
        },
      });
      setRecommendations(data.recommendations);
    } catch (requestError) {
      setRecommendations([]);
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="recommendation-section">
      <div className="section-heading">
        <div><div className="eyebrow">A GOOD MATCH FOR YOU</div><h2>Find your next somewhere.</h2><p>We’ll compare your budget, interests, and starting point to suggest a few places to go.</p></div>
      </div>
      <form className="recommendation-form panel" onSubmit={findRecommendations}>
        <label className="form-field"><span>Starting from</span><input required maxLength={120} value={form.starting_location} onChange={(event) => update("starting_location", event.target.value)} placeholder="e.g. Phagwara" /></label>
        <label className="form-field"><span>Total budget (₹)</span><input required type="number" min="1" value={form.budget} onChange={(event) => update("budget", event.target.value)} /></label>
        <label className="form-field"><span>Days</span><input required type="number" min="1" max="14" value={form.days} onChange={(event) => update("days", event.target.value)} /></label>
        <label className="form-field"><span>Travellers</span><input required type="number" min="1" max="20" value={form.travelers} onChange={(event) => update("travelers", event.target.value)} /></label>
        <div className="recommendation-interests"><span className="recommendation-label">What are you into?</span><div className="interest-list">{interests.map((interest) => <button type="button" key={interest} onClick={() => toggleInterest(interest)} className={`interest-chip ${form.interests.includes(interest) ? "selected" : ""}`}>{form.interests.includes(interest) && <Check size={13} />}{interest}</button>)}</div></div>
        <button className="button button-dark recommendation-submit" type="submit" disabled={loading}>{loading ? <LoaderCircle className="spin" size={17} /> : <Sparkles size={16} />}{loading ? "Finding your matches..." : "Find destinations"}<ArrowRight size={16} /></button>
      </form>

      {error && <div className="form-error recommendation-error">{error}</div>}
      {loading && <LoadingCards />}
      {!loading && hasSearched && !error && !recommendations.length && <EmptyState title="No destinations to recommend yet" text="Try again after the destination catalogue has been loaded." />}
      {!loading && recommendations.length > 0 && (
        <>
          <div className="recommendation-results">
            {recommendations.map((destination, index) => {
              const params = new URLSearchParams({
                destination_id: String(destination.id),
                origin: form.starting_location,
                budget: String(form.budget),
                days: String(form.days),
                travelers: String(form.travelers),
                interests: form.interests.join(","),
              });
              return (
                <article className="recommendation-card panel" key={destination.id}>
                  <div className="recommendation-image" style={{ backgroundImage: `url("${destination.image_url}")` }}>
                    <span className="recommendation-rank">0{index + 1} · {destination.score}% match</span>
                  </div>
                  <div className="recommendation-copy">
                    <div className="recommendation-card-heading"><div><h3>{destination.name}</h3><span><MapPin size={12} /> {destination.state}</span></div><strong className={destination.budget_status}>{destination.budget_status === "within" ? "Within budget" : "Over budget"}</strong></div>
                    <p>{destination.description}</p>
                    <div className="recommendation-estimate">{money(destination.estimated_cost)} <small>estimated for {form.days} days · {destination.distance_km === null ? "distance unavailable" : `~${destination.distance_km} km straight-line`}</small></div>
                    <div className="recommendation-tags">{destination.best_seasons.length > 0 && <span>Best: {destination.best_seasons.slice(0, 3).join(", ")}</span>}<span>{destination.activities.slice(0, 2).join(" · ")}</span></div>
                    <Link className="button button-dark recommendation-plan" to={`/planner?${params.toString()}`}>Plan this trip <ArrowRight size={15} /></Link>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="recommendation-disclaimer">Distance is approximate, straight-line distance for supported cities. Cost and best-season details are estimates; live weather is not connected.</p>
        </>
      )}
    </section>
  );
}

function DestinationCard({ destination, index = 0 }) {
  return (
    <Link className="destination-card" to="/planner">
      <div className="destination-image" style={{ backgroundImage: `url("${destination.image_url}")` }}>
        <span className="destination-number">0{index + 1}</span><button className="favorite-button" aria-label={`Save ${destination.name}`} onClick={(event) => event.preventDefault()}><Heart size={17} /></button>
        <span className="destination-category">{destination.category}</span>
      </div>
      <div className="destination-info"><div><h3>{destination.name}</h3><span><MapPin size={12} /> {destination.state}</span></div><div className="destination-rating"><Star size={13} fill="currentColor" /> {destination.rating}</div></div>
      <p className="destination-description">{destination.description}</p>
      <div className="destination-foot"><span>From {money(destination.starting_price)} <small>/ day</small></span><ArrowUpRight size={16} /></div>
    </Link>
  );
}

function ExplorePage({ destinations }) {
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState(new URLSearchParams(window.location.search).get("search") || "");
  const categories = ["All", ...new Set(destinations.map((destination) => destination.category))];
  const filtered = destinations.filter((destination) => {
    const categoryMatch = filter === "All" || destination.category === filter;
    const searchMatch = `${destination.name} ${destination.state} ${destination.description}`.toLowerCase().includes(search.toLowerCase());
    return categoryMatch && searchMatch;
  });
  return (
    <div className="page-wrap">
      <PageIntro eyebrow="FIND YOUR SOMEWHERE" title={<>A little further.<br /><em>A little closer.</em></>} description="From mountain mornings to salt-air evenings. Explore places that stay with you." />
      <div className="explore-toolbar"><div className="filter-pills">{categories.map((category) => <button key={category} className={`filter-pill ${filter === category ? "active" : ""}`} onClick={() => setFilter(category)}>{category}</button>)}</div><label className="explore-search"><Search size={17} /><input placeholder="Find a destination" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
      <div className="destination-grid explore-grid">{filtered.map((destination, index) => <DestinationCard key={destination.id} destination={destination} index={index} />)}</div>
      {!filtered.length && <EmptyState title="No places found just yet" text="Try another search or choose a different category." />}
      <section className="map-section"><div className="map-copy"><div className="eyebrow">SEE THE BIGGER PICTURE</div><h2>India, at your pace.</h2><p>Explore the places on the map, then start putting together the route that feels right.</p><span className="map-legend"><i /> Places worth the detour</span></div><div className="map-frame"><TravelMap destinations={destinations} /></div></section>
    </div>
  );
}

function TravelMap({ destinations }) {
  return (
    <MapContainer center={[22.9, 79.3]} zoom={4.5} scrollWheelZoom={false} className="travel-map">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      {destinations.map((destination) => <CircleMarker key={destination.id} center={[Number(destination.latitude), Number(destination.longitude)]} radius={8} pathOptions={{ color: "#fff", weight: 3, fillColor: "#e6815d", fillOpacity: 1 }}><Popup><strong>{destination.name}</strong><br />{destination.state}</Popup></CircleMarker>)}
    </MapContainer>
  );
}

function PlannerPage({ destinations, user, onSignIn, onSaved }) {
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState(() => ({
    origin: searchParams.get("origin") || "",
    destination_id: searchParams.get("destination_id") || "",
    budget: Number(searchParams.get("budget")) || 12000,
    days: Number(searchParams.get("days")) || 3,
    travelers: Number(searchParams.get("travelers")) || 2,
    interests: searchParams.get("interests")?.split(",").filter(Boolean) || [],
    transport: "Public transport",
    accommodation: "Budget",
  }));
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const interests = ["Mountains", "Nature", "Adventure", "Culture", "Food", "Photography", "Wellness", "Beaches"];
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const toggleInterest = (interest) => update("interests", form.interests.includes(interest) ? form.interests.filter((item) => item !== interest) : [...form.interests, interest]);

  const createPlan = async (save = false) => {
    if (save && !user) {
      onSignIn();
      return;
    }
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/ai/plan-trip/", { ...form, destination_id: Number(form.destination_id), budget: Number(form.budget), days: Number(form.days), travelers: Number(form.travelers), save });
      setPlan(data);
      if (data.trip_id) onSaved();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-wrap planner-wrap">
      <PageIntro eyebrow="YOUR TRIP, THOUGHTFULLY PUT TOGETHER" title={<>A plan that leaves<br /><em>room to wander.</em></>} description="Give us the little details. We’ll sketch out a thoughtful itinerary and a budget to go with it." />
      <div className="planner-layout">
        <form className="planner-form panel" onSubmit={(event) => { event.preventDefault(); createPlan(); }}>
          <div className="form-section-title"><span>01</span><div><h3>The where & when</h3><p>Start with the basics. You can change your mind later.</p></div></div>
          <div className="field-row">
            <label className="form-field"><span>Leaving from</span><input value={form.origin} onChange={(e) => update("origin", e.target.value)} placeholder="e.g. Delhi" /></label>
            <label className="form-field"><span>Going to <b>*</b></span><select required value={form.destination_id} onChange={(e) => update("destination_id", e.target.value)}><option value="">Choose a place</option>{destinations.map((destination) => <option key={destination.id} value={destination.id}>{destination.name}, {destination.state}</option>)}</select></label>
          </div>
          <div className="field-row three-col">
            <label className="form-field"><span>Days</span><input type="number" min="1" max="14" value={form.days} onChange={(e) => update("days", e.target.value)} /></label>
            <label className="form-field"><span>Travellers</span><input type="number" min="1" max="20" value={form.travelers} onChange={(e) => update("travelers", e.target.value)} /></label>
            <label className="form-field"><span>Total budget (₹)</span><input type="number" min="1" value={form.budget} onChange={(e) => update("budget", e.target.value)} /></label>
          </div>
          <div className="form-section-title second-title"><span>02</span><div><h3>Your kind of thing</h3><p>Pick what makes a trip feel like a trip to you.</p></div></div>
          <div className="interest-list">{interests.map((interest) => <button type="button" key={interest} onClick={() => toggleInterest(interest)} className={`interest-chip ${form.interests.includes(interest) ? "selected" : ""}`}>{form.interests.includes(interest) && <Check size={13} />}{interest}</button>)}</div>
          <div className="field-row">
            <label className="form-field"><span>Getting around</span><select value={form.transport} onChange={(e) => update("transport", e.target.value)}><option>Public transport</option><option>Bike</option><option>Car</option></select></label>
            <label className="form-field"><span>Somewhere to stay</span><select value={form.accommodation} onChange={(e) => update("accommodation", e.target.value)}><option>Budget</option><option>Comfort</option><option>Premium</option></select></label>
          </div>
          {error && <div className="form-error">{error}</div>}
          <button className="button button-dark planner-submit" type="submit" disabled={loading}>{loading ? <LoaderCircle className="spin" size={17} /> : <Sparkles size={16} />}{loading ? "Putting it together..." : "Build my trip"}<ArrowRight size={16} /></button>
          <p className="form-disclaimer"><ShieldCheck size={14} /> No bookings, no pressure. This is your starting point.</p>
        </form>
        <aside className="planner-aside">
          {plan ? <PlanResult plan={plan} onSave={() => createPlan(true)} saving={loading} saved={Boolean(plan.trip_id)} user={user} /> : <div className="planner-preview"><div className="preview-top"><span className="preview-kicker"><Sparkles size={14} /> YOUR TRIP, IN A NUTSHELL</span><span className="preview-count">01 / 03</span></div><div className="preview-illustration"><div className="preview-sun" /><div className="preview-mountain m-one" /><div className="preview-mountain m-two" /><div className="preview-mountain m-three" /><span className="preview-plane">✈</span></div><div className="preview-body"><h3>A little plan.<br /><em>A lot of possibility.</em></h3><p>We’ll help with the day-by-day rhythm, some local favourites, and a budget that makes sense.</p><div className="preview-tags"><span><CalendarDays size={13} /> Day by day</span><span><Wallet size={13} /> Budget aware</span><span><Compass size={13} /> Yours to change</span></div></div><div className="preview-sticker"><Sparkles size={14} /> MADE FOR YOU</div></div>}
          <div className="aside-note"><span>“</span><p>The best trips have a plan.<br />And plenty of room to ignore it.</p></div>
        </aside>
      </div>
    </div>
  );
}

function PlanResult({ plan, onSave, saving, saved, user }) {
  const destination = plan.destination;
  return (
    <div className="plan-result panel">
      <div className="plan-success"><span><Check size={16} /></span><div><strong>Your first draft is ready</strong><small>Built around your preferences</small></div></div>
      <div className="plan-result-heading"><span className="eyebrow">A LITTLE TIME IN</span><h2>{destination}</h2><p>{plan.days.length} days · {plan.assumptions.travelers} travellers · {plan.assumptions.transport}</p></div>
      <div className={`budget-status ${plan.budget_status}`}><span>{plan.budget_status === "within" ? "Looks good for your budget" : "A little over your budget"}</span><strong>{money(plan.estimated_cost)} <small>estimated</small></strong></div>
      <div className="cost-breakdown">{Object.entries(plan.cost_breakdown).map(([category, amount]) => <div key={category}><span>{category}</span><strong>{money(amount)}</strong></div>)}</div>
      <div className="itinerary-list">{plan.days.map((day) => <article className="itinerary-day" key={day.day}><div className="day-label"><span>DAY</span><strong>{String(day.day).padStart(2, "0")}</strong></div><div><h4>{day.title.replace(/^Day \d+ · /, "")}</h4>{day.activities.map((activity) => <div className="itinerary-activity" key={`${activity.time}-${activity.name}`}><span>{activity.time}</span><span>{activity.name}</span></div>)}</div></article>)}</div>
      <div className="estimate-note"><ShieldCheck size={14} /> Prices and availability are estimates. Check with providers before booking.</div>
      <button className="button button-dark save-trip-button" onClick={onSave} disabled={saving || saved}>{saved ? <><Check size={16} /> Saved to your trips</> : user ? <><Plus size={16} /> Save this trip</> : <>Sign in to save <ArrowRight size={16} /></>}</button>
    </div>
  );
}

function TripsPage({ trips, onRefresh, onSignIn }) {
  const [selectedId, setSelectedId] = useState("");
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState({ category: "food", amount: "", description: "", spent_on: new Date().toISOString().slice(0, 10) });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const activeTrip = trips.find((trip) => String(trip.id) === String(selectedId)) || trips[0];

  useEffect(() => {
    if (activeTrip && !selectedId) setSelectedId(String(activeTrip.id));
  }, [activeTrip, selectedId]);

  const loadExpenses = useCallback(async () => {
    if (!activeTrip) return;
    try {
      const [expenseResponse, summaryResponse] = await Promise.all([
        api.get("/expenses/", { params: { trip: activeTrip.id } }),
        api.get("/expenses/summary/", { params: { trip: activeTrip.id } }),
      ]);
      setExpenses(getResults(expenseResponse.data));
      setSummary(summaryResponse.data);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  }, [activeTrip]);

  useEffect(() => { loadExpenses(); }, [loadExpenses]);

  const addExpense = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.post("/expenses/", { ...form, trip: activeTrip.id, amount: Number(form.amount) });
      setForm((current) => ({ ...current, amount: "", description: "" }));
      await loadExpenses();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  if (!localStorage.getItem("tripwise-access")) return <div className="page-wrap"><PageIntro eyebrow="YOUR JOURNEYS, ALL IN ONE PLACE" title={<>Keep your plans<br /><em>close at hand.</em></>} description="Sign in to see saved trips and keep an eye on your travel budget." /><div className="empty-panel"><Compass size={30} /><h3>Your next trip is waiting</h3><p>Sign in to save an itinerary and track trip expenses.</p><button className="button button-dark" onClick={onSignIn}>Sign in to continue <ArrowRight size={16} /></button></div></div>;

  return (
    <div className="page-wrap trips-page">
      <PageIntro eyebrow="YOUR LITTLE CORNER OF THE WORLD" title={<>Trips worth<br /><em>looking forward to.</em></>} description="Your saved plans and spending, all in one calm place." />
      {!trips.length ? <div className="empty-panel"><Compass size={30} /><h3>No saved trips. Yet.</h3><p>Make a plan you love and save it here for later.</p><Link className="button button-dark" to="/planner">Plan a trip <ArrowRight size={16} /></Link></div> : (
        <div className="dashboard-grid">
          <section className="trip-list-panel panel"><div className="panel-heading"><div><span className="eyebrow">YOUR ITINERARIES</span><h3>Saved trips</h3></div><Link to="/planner" className="round-add" aria-label="Plan a trip"><Plus size={18} /></Link></div>
            {trips.map((trip) => <button key={trip.id} className={`saved-trip ${String(activeTrip?.id) === String(trip.id) ? "active" : ""}`} onClick={() => setSelectedId(String(trip.id))}><span className="trip-thumb" style={{ backgroundImage: `url("${trip.destination_image || ""}")` }}><MapPin size={18} /></span><span className="saved-trip-copy"><strong>{trip.title}</strong><small>{trip.destination_name} · {trip.days} days</small></span><ArrowRight size={16} /></button>)}
          </section>
          <section className="budget-panel panel">
            {activeTrip && <><div className="panel-heading"><div><span className="eyebrow">A FRIENDLY LITTLE CHECK-IN</span><h3>{activeTrip.destination_name} budget</h3></div><span className="budget-icon"><Wallet size={18} /></span></div>
              <div className="budget-numbers"><div><small>Budget</small><strong>{money(activeTrip.budget)}</strong></div><div><small>Spent so far</small><strong>{money(summary?.spent)}</strong></div><div><small>Still yours</small><strong className="remaining-amount">{money(summary?.remaining ?? activeTrip.budget)}</strong></div></div>
              <div className="budget-track"><span style={{ width: `${Math.min(100, activeTrip.budget ? ((summary?.spent || 0) / activeTrip.budget) * 100 : 0)}%` }} /></div>
              <div className="expense-heading"><div><h4>Track an expense</h4><p>Little things add up. Keep them here.</p></div></div>
              <form className="expense-form" onSubmit={addExpense}><div className="field-row"><label className="form-field"><span>What was it?</span><input required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="e.g. Lunch by the river" /></label><label className="form-field"><span>Amount (₹)</span><input required type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="450" /></label></div><div className="field-row"><label className="form-field"><span>Category</span><select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}><option value="transport">Transport</option><option value="stay">Stay</option><option value="food">Food</option><option value="activities">Activities</option><option value="other">Other</option></select></label><label className="form-field"><span>Date</span><input type="date" value={form.spent_on} onChange={(e) => setForm({ ...form, spent_on: e.target.value })} /></label></div>{error && <div className="form-error">{error}</div>}<button className="button button-dark" disabled={loading}>{loading ? "Adding..." : <><Plus size={16} /> Add expense</>}</button></form>
              <div className="expense-list"><h4>Recent expenses</h4>{expenses.length ? expenses.slice(0, 5).map((expense) => <div className="expense-row" key={expense.id}><span className="expense-dot" /><span><strong>{expense.description}</strong><small>{expense.category} · {expense.spent_on}</small></span><b>{money(expense.amount)}</b></div>) : <p className="muted-copy">Your expenses will show up here.</p>}</div>
            </>}
          </section>
        </div>
      )}
    </div>
  );
}

function AssistantPage() {
  const [messages, setMessages] = useState([{ role: "assistant", text: "Hey there. I’m your PackYourBags travel companion. Ask me about packing, stretching your budget, or getting your trip off to a good start." }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const suggestions = ["What should I pack for the mountains?", "How can I travel on a budget?", "Share a few safety tips"];

  const sendMessage = async (event, text = input) => {
    event?.preventDefault();
    const message = text.trim();
    if (!message || loading) return;
    setMessages((current) => [...current, { role: "user", text: message }]);
    setInput("");
    setError("");
    setLoading(true);
    try {
      const { data } = await api.post("/ai/chat/", { message });
      setMessages((current) => [...current, { role: "assistant", text: data.reply }]);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-wrap assistant-page"><PageIntro eyebrow="A GOOD TRAVEL COMPANION" title={<>Curious is a<br /><em>good place to start.</em></>} description="A little help with the practical stuff, so you can get back to the good stuff." />
      <div className="chat-panel panel"><div className="chat-top"><span className="chat-avatar"><Sparkles size={19} /></span><span><strong>Your PackYourBags companion</strong><small><i /> Here for the little questions</small></span><span className="chat-locale">TRAVEL ASSISTANT</span></div>
        <div className="chat-messages">{messages.map((message, index) => <div key={index} className={`chat-message ${message.role}`}><span className="message-avatar">{message.role === "assistant" ? <Sparkles size={14} /> : "Y"}</span><p>{message.text}</p></div>)}{loading && <div className="chat-message assistant"><span className="message-avatar"><Sparkles size={14} /></span><p className="typing"><i /><i /><i /></p></div>}</div>
        {error && <p className="form-error">{error}</p>}
        <div className="suggestion-row">{suggestions.map((suggestion) => <button key={suggestion} onClick={(event) => sendMessage(event, suggestion)}>{suggestion}</button>)}</div>
        <form className="chat-input" onSubmit={sendMessage}><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask a travel question..." aria-label="Ask a travel question" /><button aria-label="Send message" disabled={loading || !input.trim()}><Send size={17} /></button></form><p className="chat-disclaimer">For time-sensitive advice, always check official local sources.</p>
      </div>
    </div>
  );
}

function BusinessesPage({ businesses }) {
  const [filter, setFilter] = useState("All");
  const categories = ["All", ...new Set(businesses.map((business) => business.category))];
  const filtered = businesses.filter((business) => filter === "All" || business.category === filter);
  return (
    <div className="page-wrap"><PageIntro eyebrow="GOOD PEOPLE, GOOD PLACES" title={<>Go local.<br /><em>Feel the difference.</em></>} description="Meet the stays, tables, guides, and makers who give a place its particular kind of magic." />
      <div className="explore-toolbar"><div className="filter-pills">{categories.map((category) => <button key={category} onClick={() => setFilter(category)} className={`filter-pill ${filter === category ? "active" : ""}`}>{category}</button>)}</div><span className="verified-legend"><BadgeCheck size={16} /> Community picks</span></div>
      <div className="business-grid">{filtered.map((business, index) => <article className="business-card" key={business.id}><div className={`business-art art-${index % 4}`}><span className="business-art-icon">{business.category === "Food" ? "✳" : business.category === "Stay" ? "⌂" : business.category === "Adventure" ? "↗" : "◌"}</span><span className="business-city"><MapPin size={13} />{business.city}</span></div><div className="business-content"><div className="business-topline"><span>{business.category}</span>{business.verified && <span className="verified-label"><BadgeCheck size={14} /> Local pick</span>}</div><h3>{business.name}</h3><p>{business.description}</p><div className="business-bottom"><span><Star size={14} fill="currentColor" /> {business.rating}</span><strong>{business.price_label}</strong></div></div></article>)}</div>
      {!businesses.length && <EmptyState title="Local finds are on their way" text="Start the backend and load the demo catalogue to explore community favourites." />}
      <div className="community-callout"><span className="callout-icon"><Heart size={18} /></span><div><strong>Know a local favourite?</strong><p>We’re building a more thoughtful way to travel, together.</p></div><span className="callout-note">Community listings coming soon</span></div>
    </div>
  );
}

function AuthDialog({ initialMode, setMode, onClose, onAuthenticated }) {
  const [mode, setLocalMode] = useState(initialMode);
  const [form, setForm] = useState({ username: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const setAuthMode = (next) => {
    setLocalMode(next);
    setMode(next);
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      let response;
      if (mode === "register") {
        response = await api.post("/auth/register/", form);
        onAuthenticated(response.data);
      } else {
        response = await api.post("/auth/token/", { username: form.username, password: form.password });
        onAuthenticated({ ...response.data, username: form.username });
      }
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="auth-modal panel" role="dialog" aria-modal="true" aria-labelledby="auth-title"><button className="modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button><span className="auth-mark"><Compass size={23} /></span><div className="eyebrow">{mode === "login" ? "GOOD TO SEE YOU" : "COME ON IN"}</div><h2 id="auth-title">{mode === "login" ? <>Welcome <em>back.</em></> : <>Let’s get you<br /><em>out there.</em></>}</h2><p>{mode === "login" ? "Sign in to keep your plans close." : "Create an account to save the trips you love."}</p><form onSubmit={submit}><label className="form-field"><span>Username</span><input required autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} placeholder="Your username" /></label>{mode === "register" && <label className="form-field"><span>Email</span><input required type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label>}<label className="form-field"><span>Password</span><input required minLength={mode === "register" ? 8 : undefined} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder={mode === "register" ? "At least 8 characters" : "Your password"} /></label>{error && <div className="form-error">{error}</div>}<button className="button button-dark auth-submit" disabled={loading}>{loading ? "One moment..." : mode === "login" ? "Sign in" : "Create account"}<ArrowRight size={16} /></button></form><div className="auth-switch">{mode === "login" ? "New to PackYourBags?" : "Already have an account?"} <button onClick={() => setAuthMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Create an account" : "Sign in"}</button></div></section></div>
  );
}

function PageIntro({ eyebrow, title, description }) {
  return <section className="page-intro"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></section>;
}

function EmptyState({ title, text }) {
  return <div className="empty-panel"><Compass size={30} /><h3>{title}</h3><p>{text}</p></div>;
}

function LoadingCards() {
  return <div className="loading-cards"><LoaderCircle className="spin" size={22} /> Finding your next somewhere...</div>;
}

function NotFound() {
  return <div className="not-found"><span className="eyebrow">A LITTLE OFF THE MAP</span><h1>This path ends<br /><em>somewhere else.</em></h1><Link to="/" className="button button-dark">Back to the beginning <ArrowRight size={16} /></Link></div>;
}

export default App;
