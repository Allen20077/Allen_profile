
import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import {
  LockKeyhole,
  Plus,
  Trash2,
  LogOut,
  FolderKanban,
  Award,
  Upload,
} from "lucide-react";

export default function Admin() {
  const [session, setSession] = useState(null);
  const [section, setSection] = useState("projects");
  const [items, setItems] = useState([]);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

const emptyForm = {
  name: "",
  category: "",
  description: "",
  technologies: "",
  github: "",
  demo: "",
  external_url: "",
  issuer: "",
  date: "",
  file_url: "",
  featured: false,
};

  const [form, setForm] = useState(emptyForm);
  const isProjects = section === "projects";

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => setSession(session)
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session) loadItems();
  }, [session, section]);

  async function login(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) setMessage(error.message);
    else setSession(data.session);

    setLoading(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    setSession(null);
    setItems([]);
  }

  async function loadItems() {
    setLoading(true);

    const { data, error } = await supabase
      .from(section)
      .select("*")
      .order("created_at", { ascending: false });

    if (error) setMessage(error.message);
    else setItems(data || []);

    setLoading(false);
  }

  function startNew() {
    setEditing(null);
    setForm(emptyForm);
    setMessage("");
  }

  function editItem(item) {
    setEditing(item.id);
    setForm({
      ...emptyForm,
      ...item,
      technologies: Array.isArray(item.technologies)
        ? item.technologies.join(", ")
        : "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadFile(file) {
    if (!file) return null;

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = `${section}/${Date.now()}-${safeName}`;

    const { error } = await supabase.storage
      .from("portfolio-assets")
      .upload(path, file, { upsert: false });

    if (error) throw error;

    const { data } = supabase.storage
      .from("portfolio-assets")
      .getPublicUrl(path);

    return data.publicUrl;
  }

  async function saveItem(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const file = e.currentTarget.elements.asset?.files?.[0];
      const uploadedUrl = file ? await uploadFile(file) : null;

      let payload;
if (isProjects) {
  const slug = form.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  payload = {
    name: form.name.trim(),
    slug,
    category: form.category,
    description: form.description,
    technologies: form.technologies
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
    github: form.github.trim(),
    demo: form.demo.trim(),
    external_url: form.external_url.trim(),
    image_url: uploadedUrl || form.image_url || "",
  };
      } else {
        payload = {
          name: form.name,
          issuer: form.issuer,
          category: form.category,
          description: form.description,
          date: form.date,
          file_url: uploadedUrl || form.file_url || "",
          featured: Boolean(form.featured),
        };
      }

      const result = editing
        ? await supabase.from(section).update(payload).eq("id", editing)
        : await supabase.from(section).insert(payload);

      if (result.error) throw result.error;

      setMessage(editing ? "Changes saved." : "New item added.");
      setForm(emptyForm);
      setEditing(null);
      await loadItems();
    } catch (error) {
      setMessage(error.message || "Unable to save item.");
    }

    setLoading(false);
  }

  async function deleteItem(id) {
    if (!window.confirm("Permanently delete this item?")) return;

    const { error } = await supabase
      .from(section)
      .delete()
      .eq("id", id);

    if (error) setMessage(error.message);
    else {
      setMessage("Item deleted.");
      loadItems();
    }
  }

  if (!session) {
    return (
      <main className="admin-page">
        <form className="admin-login" onSubmit={login}>
          <LockKeyhole size={34} />
          <h1>Portfolio Admin</h1>
          <p>Sign in to manage your portfolio.</p>

          <input
            type="email"
            placeholder="Admin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>

          {message && <p>{message}</p>}
        </form>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <div className="admin-header">
        <div>
          <span>PORTFOLIO CONTROL CENTER</span>
          <h1>Manage your portfolio.</h1>
        </div>

        <button onClick={logout}>
          <LogOut size={17} /> Sign out
        </button>
      </div>

      <div className="admin-tabs">
        <button
          className={isProjects ? "active" : ""}
          onClick={() => {
            setSection("projects");
            startNew();
          }}
        >
          <FolderKanban size={17} /> Projects
        </button>

        <button
          className={!isProjects ? "active" : ""}
          onClick={() => {
            setSection("certifications");
            startNew();
          }}
        >
          <Award size={17} /> Certifications
        </button>
      </div>

      <section className="admin-panel">
        <h2>{editing ? "Edit item" : `Add ${isProjects ? "project" : "certification"}`}</h2>

        <form className="admin-form" onSubmit={saveItem}>
          <input
            placeholder="Name / title"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />

          {isProjects ? (
            <>
              <input
                placeholder="URL slug (optional)"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
              />

              <input
                placeholder="GitHub URL"
                value={form.github}
                onChange={(e) => setForm({ ...form, github: e.target.value })}
              />
<input
  placeholder="Chrome Web Store URL (optional)"
  value={form.external_url}
  onChange={(e) =>
    setForm({ ...form, external_url: e.target.value })
  }
/>
              <input
                placeholder="Live demo URL"
                value={form.demo}
                onChange={(e) => setForm({ ...form, demo: e.target.value })}
              />

              <input
                placeholder="Technologies, separated by commas"
                value={form.technologies}
                onChange={(e) => setForm({ ...form, technologies: e.target.value })}
              />
            </>
          ) : (
            <>
              <input
                placeholder="Issuing organization"
                value={form.issuer}
                onChange={(e) => setForm({ ...form, issuer: e.target.value })}
              />

              <input
                placeholder="Completion date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />

              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                />
                Featured certification
              </label>
            </>
          )}

          <input
            placeholder="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />

          <textarea
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={4}
          />

          <label className="admin-upload">
            <Upload size={18} />
            Upload {isProjects ? "project image" : "certificate file"}
            <input
              name="asset"
              type="file"
              accept={isProjects ? "image/*" : ".pdf,image/*"}
            />
          </label>

          <div className="admin-form-actions">
            <button type="submit" disabled={loading}>
              {loading ? "Saving..." : editing ? "Save changes" : "Add item"}
            </button>

            <button type="button" onClick={startNew}>
              Clear
            </button>
          </div>
        </form>

        {message && <p className="admin-message">{message}</p>}
      </section>

      <section className="admin-panel">
        <h2>Existing {section}</h2>

        {loading && <p>Loading...</p>}

        {items.map((item, index) => (
          <article className="admin-item" key={item.id}>
            <div>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{item.name}</strong>
            </div>

            <div>
              <button onClick={() => editItem(item)}>Edit</button>
              <button onClick={() => deleteItem(item.id)}>
                <Trash2 size={16} /> Delete
              </button>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
