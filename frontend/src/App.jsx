
import { useEffect, useState } from "react";
import {
  Snowflake, LayoutDashboard, Package, Home, Truck,
  RefreshCw, Plus, HeartHandshake, CheckCircle2,
  Clock3, AlertCircle, ArrowRight, MapPin
} from "lucide-react";

const API = import.meta.env.VITE_API_URL;

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

const money = (n) => Number(n || 0).toLocaleString("en-IN");

export default function App() {
  const [tab, setTab] = useState("Overview");
  const [metrics, setMetrics] = useState({});
  const [donations, setDonations] = useState([]);
  const [requests, setRequests] = useState([]);
  const [matches, setMatches] = useState([]);
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [volunteer, setVolunteer] = useState("VOLUNTEER_001");

  const [donationForm, setDonationForm] = useState({
    itemType: "Blankets", quantity: 10, collectionPoint: ""
  });
  const [requestForm, setRequestForm] = useState({
    shelterName: "", itemType: "Blankets", quantity: 10, priority: "NORMAL"
  });

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [m, d, r, mt, dl] = await Promise.all([
        request("/dashboard/metrics"),
        request("/donations"),
        request("/shelter-requests"),
        request("/matches"),
        request("/deliveries")
      ]);
      setMetrics(m);
      setDonations(d.donations || []);
      setRequests(r.requests || []);
      setMatches(mt.matches || []);
      setDeliveries(dl.deliveries || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadData(); }, []);

  function notify(text) {
    setMessage(text);
    setError("");
    setTimeout(() => setMessage(""), 3500);
  }

  async function submitDonation(e) {
    e.preventDefault();
    try {
      await request("/donations", {
        method: "POST",
        body: JSON.stringify({
          ...donationForm,
          quantity: Number(donationForm.quantity)
        })
      });
      notify("Donation successfully recorded!");
      setDonationForm({ itemType: "Blankets", quantity: 10, collectionPoint: "" });
      loadData();
    } catch (e) { setError(e.message); }
  }

  async function submitRequest(e) {
    e.preventDefault();
    try {
      await request("/shelter-requests", {
        method: "POST",
        body: JSON.stringify({
          ...requestForm,
          quantity: Number(requestForm.quantity)
        })
      });
      notify("Shelter request successfully submitted!");
      setRequestForm({ shelterName: "", itemType: "Blankets", quantity: 10, priority: "NORMAL" });
      loadData();
    } catch (e) { setError(e.message); }
  }

  async function allocate(match) {
    const quantity = Number(prompt("Quantity to allocate:", match.quantity || 1));
    if (!Number.isInteger(quantity) || quantity <= 0) return;
    try {
      await request("/deliveries", {
        method: "POST",
        body: JSON.stringify({
          donationId: match.donationId,
          requestId: match.requestId,
          quantity
        })
      });
      notify("Stock allocated. Delivery created!");
      loadData();
    } catch (e) { setError(e.message); }
  }

  async function claim(id) {
    try {
      await request(`/deliveries/${id}/claim`, {
        method: "POST",
        body: JSON.stringify({ volunteerId: volunteer })
      });
      notify("Delivery claimed successfully!");
      loadData();
    } catch (e) { setError(e.message); }
  }

  async function complete(id) {
    try {
      await request(`/deliveries/${id}/complete`, {
        method: "PATCH",
        body: JSON.stringify({ volunteerId: volunteer })
      });
      notify("Delivery marked as completed!");
      loadData();
    } catch (e) { setError(e.message); }
  }

  const nav = [
    ["Overview", LayoutDashboard],
    ["Donations", Package],
    ["Shelter Requests", Home],
    ["Matching", HeartHandshake],
    ["Deliveries", Truck]
  ];

  const statCards = [
    ["Total Donated", metrics.totalDonated, "items", Package],
    ["Available Stock", metrics.availableStock, "items", Snowflake],
    ["Requested", metrics.requested, "items", Home],
    ["Delivered", metrics.delivered, "items", Truck],
    ["Pending Requests", metrics.pendingRequests, "requests", Clock3],
    ["Active Deliveries", metrics.activeDeliveries, "deliveries", HeartHandshake]
  ];

  const card = "bg-white border border-slate-200 rounded-2xl p-5 shadow-sm";
  const input = "w-full border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-500 bg-white";
  const primary = "inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-2.5 font-semibold transition disabled:opacity-50";

  return (
    <div className="min-h-screen flex">
      <aside className="hidden md:flex w-64 bg-slate-950 text-white flex-col p-5">
        <div className="flex items-center gap-3 mb-10">
          <div className="bg-blue-500 p-2.5 rounded-xl"><Snowflake size={25}/></div>
          <div><h1 className="font-bold text-xl">WinterRelief</h1><p className="text-xs text-slate-400">Relief coordination platform</p></div>
        </div>
        <p className="text-xs text-slate-500 uppercase tracking-widest mb-3">Workspace</p>
        <nav className="space-y-2">
          {nav.map(([name, Icon]) => (
            <button key={name} onClick={() => setTab(name)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm ${tab === name ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-slate-800"}`}>
              <Icon size={18}/>{name}
            </button>
          ))}
        </nav>
        <div className="mt-auto bg-slate-900 rounded-xl p-4">
          <Snowflake className="text-blue-400 mb-2"/>
          <p className="font-semibold text-sm">Spread warmth this winter.</p>
          <p className="text-xs text-slate-400 mt-1">Every donation can make a difference.</p>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <header className="bg-white border-b border-slate-200 px-5 md:px-8 py-4 flex justify-between items-center">
          <div>
            <div className="flex items-center gap-2 text-blue-600 text-xs font-semibold uppercase tracking-wider"><Snowflake size={14}/> Winter Relief Network</div>
            <h2 className="text-xl md:text-2xl font-bold mt-1">{tab}</h2>
          </div>
          <button onClick={loadData} className="border border-slate-200 rounded-xl p-2.5 hover:bg-slate-50" title="Refresh data"><RefreshCw size={18} className={loading ? "animate-spin" : ""}/></button>
        </header>

        <div className="md:hidden flex overflow-x-auto gap-2 p-3 bg-white border-b">
          {nav.map(([name]) => <button key={name} onClick={() => setTab(name)} className={`whitespace-nowrap px-3 py-2 rounded-lg text-sm ${tab === name ? "bg-blue-600 text-white" : "bg-slate-100"}`}>{name}</button>)}
        </div>

        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6">
          {message && <div className="bg-green-50 border border-green-200 text-green-800 p-3 rounded-xl flex gap-2"><CheckCircle2 size={18}/>{message}</div>}
          {error && <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl flex gap-2"><AlertCircle size={18}/>{error}</div>}

          {tab === "Overview" && <>
            <div className="rounded-2xl p-6 md:p-8 text-white bg-gradient-to-r from-blue-950 via-blue-800 to-sky-600">
              <p className="text-blue-100 text-sm font-medium">WINTERRELIEF · COMMUNITY IMPACT</p>
              <h3 className="text-2xl md:text-3xl font-bold mt-2">Warmth begins with you.</h3>
              <p className="text-blue-100 mt-2 max-w-xl">Coordinate winter donations, connect shelters with essential supplies, and empower volunteers to deliver help where it matters.</p>
              <div className="flex flex-wrap gap-3 mt-5">
                <button onClick={() => setTab("Donations")} className="bg-white text-blue-900 rounded-xl px-4 py-2.5 font-semibold">Donate supplies <ArrowRight className="inline ml-1" size={16}/></button>
                <button onClick={() => setTab("Shelter Requests")} className="bg-blue-700 border border-blue-400 rounded-xl px-4 py-2.5 font-semibold">Request support</button>
              </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 md:gap-5">
              {statCards.map(([label, value, unit, Icon]) => <div className={card} key={label}>
                <div className="flex justify-between items-center"><span className="text-slate-500 text-xs md:text-sm">{label}</span><Icon className="text-blue-500" size={19}/></div>
                <p className="text-2xl md:text-3xl font-bold mt-3">{money(value)}</p>
                <p className="text-xs text-slate-400 mt-1">{unit}</p>
              </div>)}
            </div>
            <div className={card}>
              <h3 className="font-bold text-lg mb-4">Recent activity</h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-slate-50 rounded-xl p-4"><Package className="text-blue-600 mb-2"/><p className="font-semibold">{donations.length} donation records</p><p className="text-sm text-slate-500">Supplies registered in the network</p></div>
                <div className="bg-slate-50 rounded-xl p-4"><Home className="text-blue-600 mb-2"/><p className="font-semibold">{requests.length} shelter requests</p><p className="text-sm text-slate-500">Requests awaiting or receiving support</p></div>
              </div>
            </div>
          </>}

          {tab === "Donations" && <>
            <form onSubmit={submitDonation} className={card + " space-y-4"}>
              <h3 className="font-bold text-lg">Register a donation</h3>
              <div className="grid md:grid-cols-3 gap-3">
                <label className="text-sm font-medium">Item type<input className={input+" mt-1"} value={donationForm.itemType} onChange={e=>setDonationForm({...donationForm,itemType:e.target.value})} required/></label>
                <label className="text-sm font-medium">Quantity<input className={input+" mt-1"} type="number" min="1" value={donationForm.quantity} onChange={e=>setDonationForm({...donationForm,quantity:e.target.value})} required/></label>
                <label className="text-sm font-medium">Collection point<input className={input+" mt-1"} placeholder="Enter collection location" value={donationForm.collectionPoint} onChange={e=>setDonationForm({...donationForm,collectionPoint:e.target.value})} required/></label>
              </div>
              <button className={primary}><Plus size={17}/> Add donation</button>
            </form>
            <div className={card}>
              <h3 className="font-bold text-lg mb-4">Donation inventory</h3>
              <div className="overflow-x-auto"><table className="w-full text-sm text-left">
                <thead className="text-slate-500 border-b"><tr><th className="py-3">Item</th><th>Quantity</th><th>Available</th><th>Collection point</th><th>Status</th></tr></thead>
                <tbody>{donations.map(d=><tr key={d.donationId} className="border-b last:border-0"><td className="py-3 font-semibold capitalize">{d.itemType}</td><td>{d.quantity}</td><td>{d.availableQuantity}</td><td>{d.collectionPoint}</td><td><span className="bg-green-50 text-green-700 px-2 py-1 rounded-lg">{d.status}</span></td></tr>)}</tbody>
              </table></div>
              {!donations.length && <p className="text-slate-400 text-sm py-4">No donations recorded yet.</p>}
            </div>
          </>}

          {tab === "Shelter Requests" && <>
            <form onSubmit={submitRequest} className={card+" space-y-4"}>
              <h3 className="font-bold text-lg">Submit a shelter request</h3>
              <div className="grid md:grid-cols-4 gap-3">
                <label className="text-sm font-medium">Shelter name<input className={input+" mt-1"} value={requestForm.shelterName} onChange={e=>setRequestForm({...requestForm,shelterName:e.target.value})} required/></label>
                <label className="text-sm font-medium">Item type<input className={input+" mt-1"} value={requestForm.itemType} onChange={e=>setRequestForm({...requestForm,itemType:e.target.value})} required/></label>
                <label className="text-sm font-medium">Quantity<input className={input+" mt-1"} type="number" min="1" value={requestForm.quantity} onChange={e=>setRequestForm({...requestForm,quantity:e.target.value})} required/></label>
                <label className="text-sm font-medium">Priority<select className={input+" mt-1"} value={requestForm.priority} onChange={e=>setRequestForm({...requestForm,priority:e.target.value})}><option>LOW</option><option>NORMAL</option><option>HIGH</option><option>URGENT</option></select></label>
              </div>
              <button className={primary}><Plus size={17}/> Submit request</button>
            </form>
            <div className={card}>
              <h3 className="font-bold text-lg mb-4">Shelter requests</h3>
              {requests.map(r=><div key={r.requestId} className="py-4 border-b last:border-0 flex flex-wrap justify-between gap-3">
                <div><p className="font-semibold">{r.shelterName}</p><p className="text-sm text-slate-500 capitalize">{r.itemType} · {r.remainingQuantity} remaining of {r.requestedQuantity}</p></div>
                <div className="flex gap-2 items-center"><span className="text-xs rounded-lg bg-orange-50 text-orange-700 px-2 py-1">{r.priority}</span><span className="text-xs rounded-lg bg-slate-100 px-2 py-1">{r.status}</span></div>
              </div>)}
              {!requests.length && <p className="text-slate-400 text-sm">No shelter requests yet.</p>}
            </div>
          </>}

          {tab === "Matching" && <div className={card}>
            <div className="flex justify-between items-center mb-2"><div><h3 className="font-bold text-lg">Donation matching</h3><p className="text-sm text-slate-500">Match available supplies with shelter needs.</p></div><button onClick={loadData} className="text-blue-600 text-sm font-semibold">Refresh</button></div>
            {matches.map((m,i)=><div key={i} className="border border-slate-200 rounded-xl p-4 mt-4">
              <div className="flex flex-wrap justify-between gap-3"><div><p className="font-semibold">{m.shelterName}</p><p className="text-sm text-slate-500 capitalize">{m.itemType} · {m.quantity} suggested</p></div><span className="text-green-700 bg-green-50 px-3 py-1 rounded-lg text-xs h-fit">Potential match</span></div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-3"><MapPin size={14}/>{m.collectionPoint}</div>
              <button className={primary+" mt-4"} onClick={()=>allocate(m)}>Allocate supplies <ArrowRight size={16}/></button>
            </div>)}
            {!matches.length && <p className="text-slate-400 py-6">No current matches available.</p>}
          </div>}

          {tab === "Deliveries" && <>
            <div className={card}>
              <h3 className="font-bold text-lg">Volunteer identity</h3>
              <p className="text-sm text-slate-500 mb-3">Use a demo volunteer ID to claim and complete deliveries.</p>
              <input className={input+" max-w-sm"} value={volunteer} onChange={e=>setVolunteer(e.target.value)} placeholder="Volunteer ID"/>
            </div>
            <div className={card}>
              <h3 className="font-bold text-lg mb-4">Delivery tasks</h3>
              {deliveries.map(d=><div key={d.deliveryId} className="border border-slate-200 rounded-xl p-4 mb-3">
                <div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold">Delivery · {String(d.deliveryId).slice(0,8)}</p><p className="text-sm text-slate-500">Quantity: {d.quantity} · Volunteer: {d.volunteerId || "Unassigned"}</p></div><span className="bg-blue-50 text-blue-700 rounded-lg px-3 py-1 text-xs h-fit">{d.status}</span></div>
                <div className="flex gap-2 mt-4">
                  {d.status === "PENDING" && <button className={primary} onClick={()=>claim(d.deliveryId)}>Claim delivery</button>}
                  {d.status === "CLAIMED" && d.volunteerId === volunteer && <button className={primary} onClick={()=>complete(d.deliveryId)}><CheckCircle2 size={16}/> Mark completed</button>}
                </div>
              </div>)}
              {!deliveries.length && <p className="text-slate-400">No deliveries created yet. Use Matching to allocate supplies.</p>}
            </div>
          </>}
          <footer className="text-center text-xs text-slate-400 py-4">WinterRelief · Built with React, AWS Lambda, API Gateway & DynamoDB</footer>
        </div>
      </main>
    </div>
  );
}
