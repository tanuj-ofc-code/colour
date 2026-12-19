import React, { useState, useEffect } from 'react';

// Change this URL if your Spring Boot backend runs on a different port or path
const API_BASE_URL = 'http://localhost:8080/api/colors';

// Helper function to check if a color is light or dark for readable text contrast
const isLightColor = (hex) => {
  if (!hex || typeof hex !== 'string') return true;
  const cleanHex = hex.replace('#', '');
  if (cleanHex.length !== 6) return true;
  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);
  // YIQ luminance formula
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 128;
};

export default function App() {
  // State for color list
  const [colors, setColors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState(null);

  // State for form
  const [formData, setFormData] = useState({
    name: '',
    hex: '#4F46E5', // Default indigo
  });
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // UI helpers: notifications & search
  const [notification, setNotification] = useState(null);
  const [copiedHex, setCopiedHex] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Show auto-dismiss notifications
  const notify = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => {
      setNotification((prev) => (prev?.message === message ? null : prev));
    }, 3500);
  };

  // 1. READ: Fetch all colors from the backend API
  const fetchColors = async () => {
    setLoading(true);
    setBackendError(null);
    try {
      const response = await fetch(API_BASE_URL, {
        headers: { 'Accept': 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status} (${response.statusText})`);
      }

      const data = await response.json();
      
      // Normalize data to ensure both `hex` and `hexCode` backend field naming work seamlessly
      const normalizedColors = Array.isArray(data)
        ? data.map((item) => ({
            id: item.id,
            name: item.name || 'Unnamed Color',
            hex: item.hex || item.hexCode || item.colorCode || '#000000',
          }))
        : [];

      setColors(normalizedColors);
    } catch (err) {
      console.error('Error fetching colors:', err);
      setBackendError(
        `Failed to connect to backend at ${API_BASE_URL}. Ensure your Spring Boot server is running and CORS is enabled.`
      );
    } finally {
      setLoading(false);
    }
  };

  // Trigger initial fetch on component mount
  useEffect(() => {
    fetchColors();
  }, []);

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // 2. CREATE or UPDATE: Submit form to backend
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      notify('Please enter a color name', 'error');
      return;
    }

    // Ensure hex starts with # and is 7 characters
    let formattedHex = formData.hex.trim();
    if (!formattedHex.startsWith('#')) {
      formattedHex = `#${formattedHex}`;
    }
    const hexRegex = /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
    if (!hexRegex.test(formattedHex)) {
      notify('Please enter a valid hex color code (e.g. #3B82F6)', 'error');
      return;
    }

    setSubmitting(true);

    // Payload includes both `hex` and `hexCode` to be compatible with whatever field name the Spring Boot entity uses
    const payload = {
      name: formData.name.trim(),
      hex: formattedHex,
      hexCode: formattedHex,
    };

    try {
      if (editingId !== null) {
        // UPDATE (PUT /api/colors/{id})
        const response = await fetch(`${API_BASE_URL}/${editingId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error(`Failed to update color (HTTP ${response.status})`);
        }

        const updatedColor = await response.json();
        const normalized = {
          id: updatedColor.id || editingId,
          name: updatedColor.name || payload.name,
          hex: updatedColor.hex || updatedColor.hexCode || payload.hex,
        };

        setColors((prev) =>
          prev.map((color) => (color.id === editingId ? normalized : color))
        );
        notify(`Color "${payload.name}" updated successfully!`);
        cancelEdit();
      } else {
        // CREATE (POST /api/colors)
        const response = await fetch(API_BASE_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error(`Failed to create color (HTTP ${response.status})`);
        }

        const createdColor = await response.json();
        const normalized = {
          id: createdColor.id || Date.now(),
          name: createdColor.name || payload.name,
          hex: createdColor.hex || createdColor.hexCode || payload.hex,
        };

        setColors((prev) => [normalized, ...prev]);
        notify(`Color "${payload.name}" added successfully!`);
        setFormData({ name: '', hex: '#4F46E5' });
      }
    } catch (err) {
      console.error('Save error:', err);
      notify(err.message || 'Error saving color', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // 3. EDIT: Populate form with existing color data
  const handleEdit = (color) => {
    setEditingId(color.id);
    setFormData({
      name: color.name,
      hex: color.hex,
    });
    // Smooth scroll to the top form for better UX on mobile
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Cancel editing mode
  const cancelEdit = () => {
    setEditingId(null);
    setFormData({ name: '', hex: '#4F46E5' });
  };

  // 4. DELETE: Remove color from backend and state
  const handleDelete = async (id, colorName) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete "${colorName || 'this color'}"?`
    );
    if (!confirmDelete) return;

    try {
      const response = await fetch(`${API_BASE_URL}/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok && response.status !== 204 && response.status !== 200) {
        throw new Error(`Failed to delete color (HTTP ${response.status})`);
      }

      setColors((prev) => prev.filter((color) => color.id !== id));
      notify(`Deleted "${colorName}" successfully!`);

      // If we were editing the item that just got deleted, reset the form
      if (editingId === id) {
        cancelEdit();
      }
    } catch (err) {
      console.error('Delete error:', err);
      notify(err.message || 'Error deleting color', 'error');
    }
  };

  // Copy hex code to clipboard
  const copyToClipboard = (hex) => {
    navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 2000);
  };

  // Filter colors based on search query
  const filteredColors = colors.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.hex.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 sm:p-6 lg:p-10">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header Section */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-pink-500 flex items-center justify-center text-white shadow-md shadow-indigo-100">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h4a2 2 0 012 2v12a4 4 0 01-4 4zm0 0h12a2 2 0 002-2v-4a2 2 0 00-2-2h-2.343M11 7.343l1.657-1.657a2 2 0 012.828 0l2.829 2.829a2 2 0 010 2.828l-8.486 8.485M7 17h.01" />
                </svg>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Color Palette Manager
              </h1>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Spring Boot REST API CRUD integration with React & Tailwind CSS
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
              Total Colors: {colors.length}
            </span>
            <button
              onClick={fetchColors}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 transition shadow-sm"
              title="Refresh color list"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh
            </button>
          </div>
        </header>

        {/* Toast Notification */}
        {notification && (
          <div
            className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border transition-all transform animate-bounce ${
              notification.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <span className="text-lg">
              {notification.type === 'error' ? '⚠️' : '✅'}
            </span>
            <p className="text-sm font-medium">{notification.message}</p>
          </div>
        )}

        {/* Backend Connectivity Warning Banner */}
        {backendError && (
          <div className="bg-amber-50 border-l-4 border-amber-500 p-4 rounded-r-xl shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="text-amber-600 text-xl">⚠️</span>
              <div>
                <h3 className="text-sm font-semibold text-amber-900">
                  Backend API Connection Notice
                </h3>
                <p className="text-xs text-amber-700 mt-0.5">{backendError}</p>
              </div>
            </div>
            <button
              onClick={fetchColors}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg transition whitespace-nowrap self-start sm:self-auto"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* Main Grid: Form on the Left, List on the Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Color Form */}
          <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sticky top-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                {editingId ? (
                  <>
                    <span className="flex h-2.5 w-2.5 rounded-full bg-amber-500" />
                    Edit Color
                  </>
                ) : (
                  <>
                    <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    Add New Color
                  </>
                )}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="text-xs text-slate-500 hover:text-slate-800 underline font-medium"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Color Name Input */}
              <div>
                <label
                  htmlFor="color-name"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Color Name
                </label>
                <input
                  id="color-name"
                  type="text"
                  name="name"
                  placeholder="e.g. Royal Blue, Crimson, Mint"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                />
              </div>

              {/* Hex Color Code & Native Color Picker */}
              <div>
                <label
                  htmlFor="color-hex"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Hex Color Code
                </label>
                <div className="flex items-center gap-2">
                  {/* Native Color Picker swatch button */}
                  <div className="relative w-11 h-11 rounded-xl overflow-hidden border border-slate-300 shadow-inner flex-shrink-0 cursor-pointer">
                    <input
                      type="color"
                      name="hex"
                      value={
                        /^#([0-9A-Fa-f]{6})$/.test(formData.hex)
                          ? formData.hex
                          : '#4F46E5'
                      }
                      onChange={handleInputChange}
                      className="absolute -top-3 -left-3 w-16 h-16 cursor-pointer border-0"
                      title="Click to pick a color visually"
                    />
                  </div>

                  {/* Text Input for Hex Code */}
                  <div className="relative flex-1">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 font-mono text-sm">
                      #
                    </span>
                    <input
                      id="color-hex"
                      type="text"
                      name="hex"
                      placeholder="4F46E5"
                      value={formData.hex.replace('#', '')}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          hex: `#${e.target.value.replace('#', '')}`,
                        }))
                      }
                      maxLength={7}
                      required
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm font-mono bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent uppercase transition"
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Live Color Preview Card */}
              <div>
                <span className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  Live Preview
                </span>
                <div
                  className="h-20 rounded-xl shadow-inner border border-black/10 flex flex-col justify-center items-center p-3 transition-colors duration-200"
                  style={{ backgroundColor: formData.hex }}
                >
                  <span
                    className="font-bold text-sm"
                    style={{
                      color: isLightColor(formData.hex) ? '#0f172a' : '#ffffff',
                    }}
                  >
                    {formData.name.trim() || 'Color Name Preview'}
                  </span>
                  <span
                    className="font-mono text-xs opacity-90"
                    style={{
                      color: isLightColor(formData.hex) ? '#334155' : '#e2e8f0',
                    }}
                  >
                    {formData.hex.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`flex-1 flex justify-center items-center py-2.5 px-4 rounded-xl text-sm font-semibold text-white shadow-sm transition ${
                    editingId
                      ? 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500'
                      : 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500'
                  } focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50`}
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-2">
                      <svg
                        className="animate-spin h-4 w-4 text-white"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8v8H4z"
                        ></path>
                      </svg>
                      Saving...
                    </span>
                  ) : editingId ? (
                    'Update Color'
                  ) : (
                    '+ Add Color'
                  )}
                </button>

                {editingId && (
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </section>

          {/* Right Column: Color List Display */}
          <section className="lg:col-span-7 space-y-4">
            
            {/* Search and Count Bar */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
              <svg
                className="w-4 h-4 text-slate-400 ml-1.5 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search colors by name or hex code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-sm bg-transparent border-0 focus:outline-none placeholder-slate-400"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-slate-400 hover:text-slate-600 px-2"
                >
                  Clear
                </button>
              )}
            </div>

            {/* List / Loading / Empty States */}
            {loading ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-indigo-600 border-t-transparent"></div>
                <p className="mt-3 text-sm text-slate-500 font-medium">
                  Loading colors from backend...
                </p>
              </div>
            ) : filteredColors.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
                <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                </div>
                <h3 className="text-base font-semibold text-slate-800">
                  {searchQuery ? 'No matching colors found' : 'No colors added yet'}
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {searchQuery
                    ? `No colors match "${searchQuery}". Try a different keyword or clear the search.`
                    : 'Use the form to create your first color and save it to your database.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredColors.map((color) => {
                  const isCurrentEditing = editingId === color.id;
                  return (
                    <div
                      key={color.id}
                      className={`group bg-white rounded-2xl border p-4 shadow-sm hover:shadow-md transition-all flex flex-col justify-between ${
                        isCurrentEditing
                          ? 'border-indigo-500 ring-2 ring-indigo-100'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Top Row: UI Swatch Box + Info */}
                      <div className="flex items-center gap-3.5">
                        {/* Small UI Box displaying the actual hex color */}
                        <div
                          className="w-12 h-12 rounded-xl flex-shrink-0 shadow-sm border border-black/10 transition-transform group-hover:scale-105"
                          style={{ backgroundColor: color.hex }}
                          title={`Color: ${color.hex}`}
                        />

                        {/* Name & Hex */}
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-bold text-slate-900 truncate">
                            {color.name}
                          </h4>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-xs font-semibold text-slate-500 uppercase">
                              {color.hex}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(color.hex)}
                              className="text-[10px] text-indigo-600 hover:text-indigo-800 font-medium px-1.5 py-0.5 bg-indigo-50 rounded transition"
                              title="Click to copy hex code"
                            >
                              {copiedHex === color.hex ? 'Copied!' : 'Copy'}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons: Edit and Delete */}
                      <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-slate-100">
                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => handleEdit(color)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                        >
                          <svg
                            className="w-3.5 h-3.5 text-slate-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                          </svg>
                          Edit
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => handleDelete(color.id, color.name)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg text-rose-700 bg-rose-50 hover:bg-rose-100 transition"
                        >
                          <svg
                            className="w-3.5 h-3.5 text-rose-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

      </div>
    </div>
  );
}
