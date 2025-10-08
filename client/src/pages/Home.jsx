import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import PlantList from "../components/PlantList";

export default function Home() {
  const navigate = useNavigate();
  const [plants, setPlants] = useState([]);
  const [loading, setLoading] = useState(false);

  // create form state
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [location, setLocation] = useState("");
  const [creating, setCreating] = useState(false);

  // delete workflow state
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [plantToDelete, setPlantToDelete] = useState(null);

  useEffect(() => {
    fetchPlants();
  }, []);

  async function fetchPlants() {
    setLoading(true);
    try {
      const res = await api.get("/plants");
      setPlants(res.data || []);
    } catch (err) {
      console.error("Failed to load plants", err);
      alert(err.message || "Failed to load plants");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!name.trim()) return alert("Please enter plant name");
    setCreating(true);
    try {
      const payload = { name: name.trim(), code: code.trim() || null, location: location.trim() || null };
      const res = await api.post("/plants", payload);
      const newPlant = res.data;
      setPlants((p) => [newPlant, ...p]);
      // reset form
      setName("");
      setCode("");
      setLocation("");
    } catch (err) {
      console.error("Create plant failed", err);
      alert(err.message || "Create plant failed");
    } finally {
      setCreating(false);
    }
  }

  function handleInitiateDelete() {
    setShowDeleteDialog(true);
    setPlantToDelete(null);
  }

  async function handleDeletePlant() {
    if (!plantToDelete) return;

    // Show confirmation dialog
    if (window.confirm(`Are you sure you want to delete the plant "${plantToDelete.name}"? This will delete all associated KPIs and data.`)) {
      try {
        await api.delete(`/plants/${plantToDelete.id}`);
        setPlants(plants.filter(p => p.id !== plantToDelete.id));
        setShowDeleteDialog(false);
        setPlantToDelete(null);
        alert(`Plant "${plantToDelete.name}" has been deleted successfully.`);
      } catch (err) {
        console.error("Delete plant failed", err);
        alert(err.message || "Delete plant failed");
      }
    }
  }

  function handleAccessPlant(plant) {
    navigate(`/login/${encodeURIComponent(plant.id)}`);
  }

  // Function to handle clicking on the KPI Manager Prototype header
  function handleHeaderClick(e) {
    // Check if user is logged in
    const currentPlant = localStorage.getItem("kpi-current-plant");
    const isLoggedIn = currentPlant && localStorage.getItem(`kpi-auth-${currentPlant}`) === "true";
    
    // If user is logged in, show confirmation before navigating
    if (isLoggedIn) {
      e.preventDefault(); // Prevent default navigation
      
      const confirmLogout = window.confirm(
        "You are currently logged in. Do you want to logout and go to the home page?"
      );
      
      if (confirmLogout) {
        // User confirmed - logout and go to home
        // Remove authentication data
        localStorage.removeItem(`kpi-auth-${currentPlant}`);
        localStorage.removeItem("kpi-current-plant");
        
        // Notify other components of login state change
        window.dispatchEvent(new CustomEvent('loginStateChanged'));
        
        // Reload the page to reset state
        window.location.href = "/";
      }
      // If user cancels (clicks "No"), do nothing - stay on current page
    }
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 
          className="text-2xl font-bold text-slate-800 dark:text-white cursor-pointer hover:underline"
          onClick={handleHeaderClick}
        >
          KPI Manager
        </h1>
        <p className="text-sm text-slate-600 dark:text-gray-400 mt-1">Select a plant to manage KPIs and upload KPI data files.</p>
      </div>

      <section className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-800 dark:text-white">Your Plants</h2>
          <div className="flex gap-2">
            <button onClick={fetchPlants} className="text-sm text-blue-600 dark:text-blue-400 hover:underline">Refresh</button>
            <button 
              onClick={handleInitiateDelete}
              className="text-sm bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700"
            >
              Delete Plant
            </button>
          </div>
        </div>

        {loading ? (
          <div className="p-4 bg-white dark:bg-gray-800 rounded shadow-sm text-slate-500 dark:text-gray-400">Loading plants...</div>
        ) : (
          <PlantList 
            plants={plants} 
            onSelect={handleAccessPlant} 
          />
        )}
      </section>

      {/* Delete Plant Dialog */}
      {showDeleteDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-slate-800 dark:text-white mb-4">Delete Plant</h3>
            
            <div className="mb-4">
              <label className="block text-sm text-slate-700 dark:text-gray-300 mb-2">Select Plant to Delete</label>
              <select
                value={plantToDelete ? plantToDelete.id : ""}
                onChange={(e) => {
                  const plant = plants.find(p => p.id === e.target.value);
                  setPlantToDelete(plant || null);
                }}
                className="w-full p-2 border dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
              >
                <option value="">Select a plant</option>
                {plants.map((plant) => (
                  <option key={plant.id} value={plant.id}>
                    {plant.name}
                  </option>
                ))}
              </select>
            </div>

            {plantToDelete && (
              <div className="mb-4 p-3 bg-red-50 dark:bg-red-900 rounded">
                <p className="text-sm text-red-800 dark:text-red-200">
                  <strong>Warning:</strong> Deleting "{plantToDelete.name}" will permanently remove all associated KPIs and data.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setShowDeleteDialog(false);
                  setPlantToDelete(null);
                }}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-700 rounded hover:bg-gray-300 dark:hover:bg-gray-600 text-slate-800 dark:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleDeletePlant}
                disabled={!plantToDelete}
                className={`px-4 py-2 rounded text-white ${
                  plantToDelete 
                    ? "bg-red-600 hover:bg-red-700" 
                    : "bg-red-400 cursor-not-allowed"
                }`}
              >
                Delete Plant
              </button>
            </div>
          </div>
        </div>
      )}

      <section className="mb-12 bg-white dark:bg-gray-800 p-4 rounded shadow-sm">
        <h3 className="text-lg font-semibold mb-3 text-slate-800 dark:text-white">Create New Plant</h3>
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block text-sm text-slate-700 dark:text-gray-300">Plant Name*</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 block w-full p-2 border dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
              placeholder="e.g. Plant A"
              required
            />
          </div>

          <div>
            <label className="block text-sm text-slate-700 dark:text-gray-300">Code</label>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="mt-1 block w-full p-2 border dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
              placeholder="optional code"
            />
          </div>

          <div className="sm:col-span-3">
            <label className="block text-sm text-slate-700 dark:text-gray-300">Location</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-1 block w-full p-2 border dark:border-gray-600 rounded dark:bg-gray-700 dark:text-white"
              placeholder="optional location"
            />
          </div>

          <div className="sm:col-span-3 flex gap-2 mt-2">
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-60 hover:bg-blue-700"
            >
              {creating ? "Creating..." : "Create Plant"}
            </button>
            <button
              type="button"
              onClick={() => { setName(""); setCode(""); setLocation(""); }}
              className="px-4 py-2 bg-slate-100 dark:bg-gray-700 rounded hover:bg-slate-200 dark:hover:bg-gray-600 text-slate-800 dark:text-white"
            >
              Clear
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}