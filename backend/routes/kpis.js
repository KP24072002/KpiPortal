

// import express from "express";
// import path from "path";
// import fs from "fs/promises";
// import { readJSON, writeJSON } from "../utils/fileStore.js";
// import { v4 as uuidv4 } from "uuid";

// const router = express.Router();
// const KPIS_FILE = path.join("data", "kpis.json");

// const ALLOWED_CATEGORIES = [
//   "Throughput",
//   "COST",
//   "DELIVERY",
//   "QUALITY",
//   "Safety",
//   "Productivity",
// ];

// async function loadKpis() {
//   return (await readJSON(KPIS_FILE, [])) || [];
// }
// async function saveKpis(kpis) {
//   await writeJSON(KPIS_FILE, kpis);
// }

// function isValidDateString(s) {
//   if (s === null || s === undefined || String(s).trim() === "") return false;
//   const t = Date.parse(String(s));
//   return !Number.isNaN(t);
// }

// function parseNullableNumber(v) {
//   if (v === null || v === undefined || String(v).trim() === "") return null;
//   const n = Number(v);
//   return Number.isNaN(n) ? NaN : n;
// }

// function validateActionTargets(action, effectiveTargetValue, effectiveLower, effectiveUpper) {
//   switch (action) {
//     case "increase":
//     case "decrease":
//       if (effectiveTargetValue === null) {
//         return { ok: false, message: "action 'increase'/'decrease' requires targetValue" };
//       }
//       break;
//     case "maintain":
//       if (effectiveLower === null || effectiveUpper === null) {
//         return { ok: false, message: "action 'maintain' requires targetLowerValue and targetUpperValue" };
//       }
//       break;
//     case "maximize":
//       if (effectiveUpper === null) {
//         return { ok: false, message: "action 'maximize' requires targetUpperValue" };
//       }
//       break;
//     case "minimize":
//       if (effectiveLower === null) {
//         return { ok: false, message: "action 'minimize' requires targetLowerValue" };
//       }
//       break;
//     default:
//       return { ok: false, message: "unknown action" };
//   }
//   return { ok: true };
// }

// /* ---------- Update attribute counts from rows (root cause columns) ---------- */
// async function updateAttributeCounts(kpi, headers, rows) {
//   if (!Array.isArray(kpi.attributes)) kpi.attributes = [];

//   // Initialize counts map
//   const attrCounts = {};
//   kpi.attributes.forEach(a => { attrCounts[a.id] = 0; });

//   // Detect all root-cause header indices
//   const rootCauseIndices = headers
//     .map((h, idx) => (/^root\s*cause/i.test(String(h || "").trim()) ? idx : -1))
//     .filter(idx => idx !== -1);

//   console.log("Processing updateAttributeCounts:", { headers, rowCount: rows.length, attributes: kpi.attributes });
//   console.log("Root Cause Indices:", rootCauseIndices);

//   // Scan rows for matches across all root cause columns
//   for (let r = 0; r < rows.length; r++) {
//     const row = rows[r] || [];
//     for (let ci of rootCauseIndices) {
//       const val = row[ci];
//       if (val === undefined || val === null || String(val).trim() === "") continue;
//       const s = String(val).trim().toLowerCase();

//       // Match by ID first
//       const byId = kpi.attributes.find(a => String(a.id).toLowerCase() === s);
//       if (byId) {
//         attrCounts[byId.id] = (attrCounts[byId.id] || 0) + 1;
//         console.log(`Matched ID: ${byId.id} for value '${val}', count now ${attrCounts[byId.id]}`);
//         continue;
//       }

//       // Then by name (case-insensitive)
//       const byName = kpi.attributes.find(a => String(a.name || "").toLowerCase() === s);
//       if (byName) {
//         attrCounts[byName.id] = (attrCounts[byName.id] || 0) + 1;
//         console.log(`Matched name: ${byName.name} (ID: ${byName.id}) for value '${val}', count now ${attrCounts[byName.id]}`);
//       }
//     }
//   }

//   // Update each attribute's count
//   kpi.attributes.forEach(attr => {
//     if (attrCounts[attr.id] !== undefined) {
//       attr.count = attrCounts[attr.id];
//       console.log(`Updated ${attr.name} (ID: ${attr.id}) count to ${attr.count}`);
//     }
//   });
//   console.log("Final Counts:", attrCounts);
// }

// /* ----------------- GET KPIs for a plant ----------------- */
// router.get("/plant/:plantId", async (req, res) => {
//   try {
//     const kpis = await loadKpis();
//     const list = kpis.filter(k => k.plantId === req.params.plantId);
//     res.json(list);
//   } catch (err) {
//     console.error("GET /kpis/plant/:plantId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- GET KPI by id ----------------- */
// router.get("/:kpiId", async (req, res) => {
//   try {
//     const kpis = await loadKpis();
//     const found = kpis.find(k => k.id === req.params.kpiId);
//     if (!found) return res.status(404).json({ error: "KPI not found" });
//     res.json(found);
//   } catch (err) {
//     console.error("GET /kpis/:kpiId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- Create KPI for a plant ----------------- */
// router.post("/plant/:plantId", async (req, res) => {
//   try {
//     const {
//       name,
//       description,
//       owner,
//       action,
//       presentValue,
//       targetValue,
//       targetLowerValue,
//       targetUpperValue,
//       unit,
//       deadline,
//       targetRevisionDate,
//       category,
//     } = req.body;

//     if (!name || String(name).trim() === "") return res.status(400).json({ error: "name required" });

//     const allowedActions = ["increase", "decrease", "maintain", "maximize", "minimize"];
//     const normalizedAction = typeof action === "string"
//       ? (action === "sustain" ? "maintain" : action)
//       : "maintain";
//     const act = allowedActions.includes(normalizedAction) ? normalizedAction : "maintain";

//     let catVal = "";
//     if (category !== undefined && category !== null && String(category).trim() !== "") {
//       if (!ALLOWED_CATEGORIES.includes(String(category))) {
//         return res.status(400).json({ error: `category must be one of: ${ALLOWED_CATEGORIES.join(", ")}` });
//       }
//       catVal = String(category);
//     }

//     const pv = parseNullableNumber(presentValue);
//     if (Number.isNaN(pv)) return res.status(400).json({ error: "presentValue must be numeric or empty" });

//     const tv = parseNullableNumber(targetValue);
//     if (Number.isNaN(tv)) return res.status(400).json({ error: "targetValue must be numeric or empty" });

//     const tl = parseNullableNumber(targetLowerValue);
//     if (Number.isNaN(tl)) return res.status(400).json({ error: "targetLowerValue must be numeric or empty" });

//     const tu = parseNullableNumber(targetUpperValue);
//     if (Number.isNaN(tu)) return res.status(400).json({ error: "targetUpperValue must be numeric or empty" });

//     if (deadline !== undefined && deadline !== null && String(deadline).trim() !== "" && !isValidDateString(deadline)) {
//       return res.status(400).json({ error: "deadline must be a valid date string (YYYY-MM-DD or ISO)" });
//     }
//     if (targetRevisionDate !== undefined && targetRevisionDate !== null && String(targetRevisionDate).trim() !== "" && !isValidDateString(targetRevisionDate)) {
//       return res.status(400).json({ error: "targetRevisionDate must be a valid date string (YYYY-MM-DD or ISO)" });
//     }

//     const validation = validateActionTargets(act, tv === null ? null : tv, tl === null ? null : tl, tu === null ? null : tu);
//     if (!validation.ok) return res.status(400).json({ error: validation.message });

//     const kpis = await loadKpis();
//     const id = `kpi_${uuidv4()}`;
//     const kpi = {
//       id,
//       plantId: req.params.plantId,
//       name: String(name).trim(),
//       description: description ? String(description) : "",
//       owner: owner ? String(owner) : "",
//       action: act,
//       presentValue: pv === null ? null : pv,
//       targetValue: tv === null ? null : tv,
//       targetLowerValue: tl === null ? null : tl,
//       targetUpperValue: tu === null ? null : tu,
//       unit: unit ? String(unit) : "",
//       deadline: deadline ? String(deadline) : null,
//       targetRevisionDate: targetRevisionDate ? String(targetRevisionDate) : null,
//       createdAt: new Date().toISOString(),
//       dataFile: path.join("data", "uploads", `${id}.json`),
//       breakdownCount: 0,
//       attributes: [],
//       actions: [],
//       charts: [],
//       category: catVal,
//     };

//     kpis.push(kpi);
//     await saveKpis(kpis);
//     res.status(201).json(kpi);
//   } catch (err) {
//     console.error("POST /kpis/plant/:plantId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- Update KPI metadata ----------------- */
// router.put("/:kpiId", async (req, res) => {
//   try {
//     const {
//       name,
//       description,
//       owner,
//       breakdownCount,
//       action,
//       presentValue,
//       targetValue,
//       targetLowerValue,
//       targetUpperValue,
//       unit,
//       deadline,
//       targetRevisionDate,
//       category,
//     } = req.body;

//     const kpis = await loadKpis();
//     const idx = kpis.findIndex(k => k.id === req.params.kpiId);
//     if (idx === -1) return res.status(404).json({ error: "KPI not found" });

//     if (typeof name === "string") kpis[idx].name = name;
//     if (typeof description === "string") kpis[idx].description = description;
//     if (typeof owner === "string") kpis[idx].owner = owner;

//     if (breakdownCount !== undefined) {
//       const bc = Number(breakdownCount);
//       if (!Number.isInteger(bc) || bc < 0) {
//         return res.status(400).json({ error: "breakdownCount must be a non-negative integer" });
//       }
//       kpis[idx].breakdownCount = bc;
//     }

//     const allowedActions = ["increase", "decrease", "maintain", "maximize", "minimize"];
//     const existing = kpis[idx];

//     if (presentValue !== undefined) {
//       const pv = parseNullableNumber(presentValue);
//       if (Number.isNaN(pv)) return res.status(400).json({ error: "presentValue must be numeric or null" });
//       kpis[idx].presentValue = pv === null ? null : pv;
//     }

//     let incomingTv;
//     if (targetValue !== undefined) {
//       incomingTv = parseNullableNumber(targetValue);
//       if (Number.isNaN(incomingTv)) return res.status(400).json({ error: "targetValue must be numeric or null" });
//       kpis[idx].targetValue = incomingTv === null ? null : incomingTv;
//     }

//     let incomingTl;
//     if (targetLowerValue !== undefined) {
//       incomingTl = parseNullableNumber(targetLowerValue);
//       if (Number.isNaN(incomingTl)) return res.status(400).json({ error: "targetLowerValue must be numeric or null" });
//       kpis[idx].targetLowerValue = incomingTl === null ? null : incomingTl;
//     }

//     let incomingTu;
//     if (targetUpperValue !== undefined) {
//       incomingTu = parseNullableNumber(targetUpperValue);
//       if (Number.isNaN(incomingTu)) return res.status(400).json({ error: "targetUpperValue must be numeric or null" });
//       kpis[idx].targetUpperValue = incomingTu === null ? null : incomingTu;
//     }

//     if (action !== undefined) {
//       const normAct = action === "sustain" ? "maintain" : action;
//       if (normAct === null) {
//         kpis[idx].action = "maintain";
//       } else if (typeof normAct === "string" && allowedActions.includes(normAct)) {
//         const effTv = (targetValue !== undefined) ? (incomingTv === null ? null : incomingTv) : (existing.targetValue === undefined ? null : existing.targetValue);
//         const effTl = (targetLowerValue !== undefined) ? (incomingTl === null ? null : incomingTl) : (existing.targetLowerValue === undefined ? null : existing.targetLowerValue);
//         const effTu = (targetUpperValue !== undefined) ? (incomingTu === null ? null : incomingTu) : (existing.targetUpperValue === undefined ? null : existing.targetUpperValue);

//         const validation = validateActionTargets(normAct, effTv, effTl, effTu);
//         if (!validation.ok) return res.status(400).json({ error: validation.message });

//         kpis[idx].action = normAct;
//       } else {
//         return res.status(400).json({ error: "action must be one of 'increase','decrease','maintain','maximize','minimize' (or null to reset to maintain)" });
//       }
//     }

//     if (category !== undefined) {
//       if (category === null || String(category).trim() === "") {
//         kpis[idx].category = "";
//       } else {
//         if (!ALLOWED_CATEGORIES.includes(String(category))) {
//           return res.status(400).json({ error: `category must be one of: ${ALLOWED_CATEGORIES.join(", ")}` });
//         }
//         kpis[idx].category = String(category);
//       }
//     }

//     if (unit !== undefined) {
//       kpis[idx].unit = unit ? String(unit) : "";
//     }

//     if (deadline !== undefined) {
//       if (deadline === null || String(deadline).trim() === "") {
//         kpis[idx].deadline = null;
//       } else if (!isValidDateString(deadline)) {
//         return res.status(400).json({ error: "deadline must be a valid date string" });
//       } else {
//         kpis[idx].deadline = String(deadline);
//       }
//     }

//     if (targetRevisionDate !== undefined) {
//       if (targetRevisionDate === null || String(targetRevisionDate).trim() === "") {
//         kpis[idx].targetRevisionDate = null;
//       } else if (!isValidDateString(targetRevisionDate)) {
//         return res.status(400).json({ error: "targetRevisionDate must be a valid date string" });
//       } else {
//         kpis[idx].targetRevisionDate = String(targetRevisionDate);
//       }
//     }

//     const finalAction = kpis[idx].action;
//     const finalTv = (kpis[idx].targetValue === undefined) ? null : kpis[idx].targetValue;
//     const finalTl = (kpis[idx].targetLowerValue === undefined) ? null : kpis[idx].targetLowerValue;
//     const finalTu = (kpis[idx].targetUpperValue === undefined) ? null : kpis[idx].targetUpperValue;

//     const finalValidation = validateActionTargets(finalAction, finalTv, finalTl, finalTu);
//     if (!finalValidation.ok) return res.status(400).json({ error: finalValidation.message });

//     await saveKpis(kpis);
//     res.json(kpis[idx]);
//   } catch (err) {
//     console.error("PUT /kpis/:kpiId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- DELETE KPI ----------------- */
// router.delete("/:kpiId", async (req, res) => {
//   try {
//     const kpis = await loadKpis();
//     const idx = kpis.findIndex(k => k.id === req.params.kpiId);
//     if (idx === -1) return res.status(404).json({ error: "KPI not found" });

//     const kpi = kpis[idx];

//     kpis.splice(idx, 1);
//     await saveKpis(kpis);

//     try {
//       if (kpi.dataFile) {
//         const filePath = path.resolve(kpi.dataFile);
//         await fs.unlink(filePath).catch((err) => {
//           if (err.code && err.code === "ENOENT") {
//             // file already removed / not present — ok
//           } else {
//             console.warn("Failed to remove KPI dataFile:", filePath, err.message || err);
//           }
//         });
//       }
//     } catch (err) {
//       console.warn("Error while attempting to delete KPI data file:", err);
//     }

//     res.json({ success: true });
//   } catch (err) {
//     console.error("DELETE /kpis/:kpiId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- Add attribute to KPI ----------------- */
// router.post("/:kpiId/attributes", async (req, res) => {
//   try {
//     const { name, count } = req.body;
//     if (!name || String(name).trim() === "") return res.status(400).json({ error: "attribute name required" });

//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.attributes)) kpi.attributes = [];

//     let c = 0;
//     if (count !== undefined) {
//       const n = Number(count);
//       if (!Number.isInteger(n) || n < 0) return res.status(400).json({ error: "count must be a non-negative integer" });
//       c = n;
//     }

//     const attr = { id: `attr_${uuidv4()}`, name: String(name).trim(), count: c };
//     kpi.attributes.push(attr);

//     await saveKpis(kpis);
//     res.status(201).json(attr);
//   } catch (err) {
//     console.error("POST /kpis/:kpiId/attributes error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- Update attribute ----------------- */
// router.put("/:kpiId/attributes/:attrId", async (req, res) => {
//   try {
//     const { name, count } = req.body;
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.attributes)) kpi.attributes = [];

//     const idx = kpi.attributes.findIndex(a => a.id === req.params.attrId);
//     if (idx === -1) return res.status(404).json({ error: "Attribute not found" });

//     if (name !== undefined) {
//       if (!String(name).trim()) return res.status(400).json({ error: "attribute name cannot be empty" });
//       kpi.attributes[idx].name = String(name).trim();
//     }

//     if (count !== undefined) {
//       const n = Number(count);
//       if (!Number.isInteger(n) || n < 0) return res.status(400).json({ error: "count must be a non-negative integer" });
//       kpi.attributes[idx].count = n;
//     }

//     await saveKpis(kpis);
//     res.json(kpi.attributes[idx]);
//   } catch (err) {
//     console.error("PUT /kpis/:kpiId/attributes/:attrId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- Delete attribute from KPI ----------------- */
// router.delete("/:kpiId/attributes/:attrId", async (req, res) => {
//   try {
//     const { kpiId, attrId } = req.params;
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.attributes) || kpi.attributes.length === 0) {
//       return res.status(404).json({ error: "No attributes found for this KPI" });
//     }

//     const before = kpi.attributes.length;
//     kpi.attributes = kpi.attributes.filter(a => a.id !== attrId);

//     if (kpi.attributes.length === before) {
//       return res.status(404).json({ error: "Attribute not found" });
//     }

//     await saveKpis(kpis);
//     res.json({ success: true });
//   } catch (err) {
//     console.error("DELETE /kpis/:kpiId/attributes/:attrId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- Action Plans: GET / POST / PUT / DELETE ----------------- */
// router.get("/:kpiId/actions", async (req, res) => {
//   try {
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });
//     res.json(Array.isArray(kpi.actions) ? kpi.actions : []);
//   } catch (err) {
//     console.error("GET /kpis/:kpiId/actions error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// router.post("/:kpiId/actions", async (req, res) => {
//   try {
//     const { description, deadline, responsibility, status } = req.body;
//     if (!description || String(description).trim() === "") return res.status(400).json({ error: "description required" });

//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.actions)) kpi.actions = [];

//     const action = {
//       id: `action_${uuidv4()}`,
//       description: String(description).trim(),
//       deadline: deadline ? String(deadline) : null,
//       responsibility: responsibility ? String(responsibility) : "",
//       status: status ? String(status) : "Planned",
//       createdAt: new Date().toISOString(),
//       updatedAt: new Date().toISOString()
//     };

//     kpi.actions.push(action);
//     await saveKpis(kpis);
//     res.status(201).json(action);
//   } catch (err) {
//     console.error("POST /kpis/:kpiId/actions error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// router.put("/:kpiId/actions/:actionId", async (req, res) => {
//   try {
//     const { description, deadline, responsibility, status } = req.body;
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.actions)) kpi.actions = [];

//     const idx = kpi.actions.findIndex(a => a.id === req.params.actionId);
//     if (idx === -1) return res.status(404).json({ error: "Action not found" });

//     const action = kpi.actions[idx];
//     if (description !== undefined) {
//       if (!String(description).trim()) return res.status(400).json({ error: "description cannot be empty" });
//       action.description = String(description).trim();
//     }
//     if (deadline !== undefined) action.deadline = deadline ? String(deadline) : null;
//     if (responsibility !== undefined) action.responsibility = responsibility ? String(responsibility) : "";
//     if (status !== undefined) action.status = status ? String(status) : action.status;
//     action.updatedAt = new Date().toISOString();

//     kpi.actions[idx] = action;
//     await saveKpis(kpis);
//     res.json(action);
//   } catch (err) {
//     console.error("PUT /kpis/:kpiId/actions/:actionId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// router.delete("/:kpiId/actions/:actionId", async (req, res) => {
//   try {
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.actions) || kpi.actions.length === 0) {
//       return res.status(404).json({ error: "No actions found for this KPI" });
//     }

//     const before = kpi.actions.length;
//     kpi.actions = kpi.actions.filter(a => a.id !== req.params.actionId);

//     if (kpi.actions.length === before) {
//       return res.status(404).json({ error: "Action not found" });
//     }

//     await saveKpis(kpis);
//     res.json({ success: true });
//   } catch (err) {
//     console.error("DELETE /kpis/:kpiId/actions/:actionId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- Chart configs: GET / POST / PUT / DELETE ----------------- */
// router.get("/:kpiId/charts", async (req, res) => {
//   try {
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });
//     res.json(Array.isArray(kpi.charts) ? kpi.charts : []);
//   } catch (err) {
//     console.error("GET /kpis/:kpiId/charts error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// router.post("/:kpiId/charts", async (req, res) => {
//   try {
//     const { name, config } = req.body;
//     if (!name || String(name).trim() === "") return res.status(400).json({ error: "name required" });

//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.charts)) kpi.charts = [];

//     const chart = {
//       id: `chart_${uuidv4()}`,
//       name: String(name).trim(),
//       config: typeof config === "object" && config !== null ? config : {},
//       createdAt: new Date().toISOString(),
//       updatedAt: new Date().toISOString()
//     };

//     kpi.charts.push(chart);
//     await saveKpis(kpis);
//     res.status(201).json(chart);
//   } catch (err) {
//     console.error("POST /kpis/:kpiId/charts error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// router.put("/:kpiId/charts/:chartId", async (req, res) => {
//   try {
//     const { name, config } = req.body;
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.charts)) kpi.charts = [];

//     const idx = kpi.charts.findIndex(c => c.id === req.params.chartId);
//     if (idx === -1) return res.status(404).json({ error: "Chart not found" });

//     if (name !== undefined) {
//       if (!String(name).trim()) return res.status(400).json({ error: "name cannot be empty" });
//       kpi.charts[idx].name = String(name).trim();
//     }
//     if (config !== undefined && typeof config === "object") {
//       kpi.charts[idx].config = config;
//     }
//     kpi.charts[idx].updatedAt = new Date().toISOString();

//     await saveKpis(kpis);
//     res.json(kpi.charts[idx]);
//   } catch (err) {
//     console.error("PUT /kpis/:kpiId/charts/:chartId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// router.delete("/:kpiId/charts/:chartId", async (req, res) => {
//   try {
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.charts) || kpi.charts.length === 0) {
//       return res.status(404).json({ error: "No charts found for this KPI" });
//     }

//     const before = kpi.charts.length;
//     kpi.charts = kpi.charts.filter(c => c.id !== req.params.chartId);

//     if (kpi.charts.length === before) {
//       return res.status(404).json({ error: "Chart not found" });
//     }

//     await saveKpis(kpis);
//     res.json({ success: true });
//   } catch (err) {
//     console.error("DELETE /kpis/:kpiId/charts/:chartId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- Target Revisions CRUD ----------------- */
// router.get("/:kpiId/revisions", async (req, res) => {
//   try {
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });
//     const revs = Array.isArray(kpi.targetRevisions) ? kpi.targetRevisions : [];
//     revs.sort((a, b) => {
//       if (!a.revisionDate && !b.revisionDate) return 0;
//       if (!a.revisionDate) return 1;
//       if (!b.revisionDate) return -1;
//       return a.revisionDate.localeCompare(b.revisionDate);
//     });
//     res.json(revs);
//   } catch (err) {
//     console.error("GET /kpis/:kpiId/revisions error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// router.post("/:kpiId/revisions", async (req, res) => {
//   try {
//     const { targetValue, targetLowerValue, targetUpperValue, revisionDate } = req.body;

//     function parseMaybeNumber(v) {
//       if (v === null || v === undefined || String(v).trim() === "") return null;
//       const n = Number(v);
//       return Number.isNaN(n) ? NaN : n;
//     }

//     const tv = parseMaybeNumber(targetValue);
//     const tl = parseMaybeNumber(targetLowerValue);
//     const tu = parseMaybeNumber(targetUpperValue);

//     if (tv === undefined && tl === undefined && tu === undefined) {
//     }

//     if (tv !== undefined && Number.isNaN(tv)) return res.status(400).json({ error: "targetValue must be numeric or null" });
//     if (tl !== undefined && Number.isNaN(tl)) return res.status(400).json({ error: "targetLowerValue must be numeric or null" });
//     if (tu !== undefined && Number.isNaN(tu)) return res.status(400).json({ error: "targetUpperValue must be numeric or null" });

//     if (revisionDate !== undefined && revisionDate !== null && String(revisionDate).trim() !== "" && !isValidDateString(revisionDate)) {
//       return res.status(400).json({ error: "revisionDate must be a valid date (YYYY-MM-DD or ISO) or null" });
//     }

//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.targetRevisions)) kpi.targetRevisions = [];

//     const rev = {
//       id: `rev_${uuidv4()}`,
//       targetValue: tv === null ? null : (tv === undefined ? null : tv),
//       targetLowerValue: tl === undefined ? null : tl,
//       targetUpperValue: tu === undefined ? null : tu,
//       revisionDate: revisionDate ? String(revisionDate) : null,
//       createdAt: new Date().toISOString()
//     };

//     kpi.targetRevisions.push(rev);
//     kpi.targetRevisions.sort((a, b) => {
//       if (!a.revisionDate && !b.revisionDate) return 0;
//       if (!a.revisionDate) return 1;
//       if (!b.revisionDate) return -1;
//       return a.revisionDate.localeCompare(b.revisionDate);
//     });

//     await saveKpis(kpis);
//     res.status(201).json(rev);
//   } catch (err) {
//     console.error("POST /kpis/:kpiId/revisions error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// router.delete("/:kpiId/revisions/:revId", async (req, res) => {
//   try {
//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     if (!Array.isArray(kpi.targetRevisions) || kpi.targetRevisions.length === 0) {
//       return res.status(404).json({ error: "No revisions found for this KPI" });
//     }

//     const before = kpi.targetRevisions.length;
//     kpi.targetRevisions = kpi.targetRevisions.filter(r => r.id !== req.params.revId);

//     if (kpi.targetRevisions.length === before) {
//       return res.status(404).json({ error: "Revision not found" });
//     }

//     await saveKpis(kpis);
//     res.json({ success: true });
//   } catch (err) {
//     console.error("DELETE /kpis/:kpiId/revisions/:revId error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// /* ----------------- Overwrite parsed data for a kpi ----------------- */
// router.put("/:kpiId/data", async (req, res) => {
//   try {
//     const { headers, rows } = req.body;
//     if (!Array.isArray(headers) || !Array.isArray(rows)) {
//       return res.status(400).json({ error: "headers and rows arrays required" });
//     }

//     const kpis = await loadKpis();
//     const kpi = kpis.find(k => k.id === req.params.kpiId);
//     if (!kpi) return res.status(404).json({ error: "KPI not found" });

//     const uploadObj = {
//       kpiId: kpi.id,
//       uploadedAt: new Date().toISOString(),
//       headers,
//       rows
//     };

//     await writeJSON(kpi.dataFile, uploadObj);

//     await updateAttributeCounts(kpi, headers, rows);
//     await saveKpis(kpis);

//     res.json({ success: true, uploadObj });
//   } catch (err) {
//     console.error("PUT /kpis/:kpiId/data error", err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// export default router;

// server/routes/kpis.js
import express from "express";
import { v4 as uuidv4 } from "uuid";
import pool from "../db.js";
import fs from "fs/promises";
import path from "path";
import multer from "multer";

const router = express.Router();
const UPLOADS_DIR = path.join("data", "uploads");

// Configure multer for handling file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Helper functions
// Helper function to safely convert DATE fields to YYYY-MM-DD format
// Prevents timezone-related date shifting when converting from PostgreSQL DATE fields
function formatDateSafely(dateValue) {
  if (!dateValue) return null;
  
  if (dateValue instanceof Date) {
    // For Date objects from PostgreSQL DATE fields, extract date components in local timezone
    // to avoid UTC conversion that causes date shifts
    const year = dateValue.getFullYear();
    const month = String(dateValue.getMonth() + 1).padStart(2, '0');
    const day = String(dateValue.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  // If it's already a string, validate and return
  const str = String(dateValue);
  if (str.match(/^\d{4}-\d{2}-\d{2}$/)) {
    return str;
  }
  
  // Try to parse and format
  const date = new Date(str);
  if (!isNaN(date.getTime())) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  
  return null;
}

// Helper function to update attribute counts by scanning root cause columns in uploaded data
async function updateAttributeCounts(kpiId, headers, rows) {
  try {
    console.log(`updateAttributeCounts called for KPI ${kpiId} with ${headers.length} headers and ${rows.length} rows`);
    
    // Get all attributes for this KPI
    const attrsRes = await pool.query(
      "SELECT id, name FROM attributes WHERE kpi_id = $1", 
      [kpiId]
    );
    
    if (attrsRes.rowCount === 0) {
      console.log("No attributes found for KPI", kpiId);
      return; // No attributes to update
    }
    
    const attributes = attrsRes.rows;
    console.log(`Found ${attributes.length} attributes for KPI ${kpiId}`);
    
    // Initialize counts map
    const attrCounts = {};
    attributes.forEach(attr => { 
      attrCounts[attr.id] = 0; 
    });

    // Detect all root-cause header indices
    const rootCauseIndices = headers
      .map((h, idx) => (/^root\s*cause/i.test(String(h || "").trim()) ? idx : -1))
      .filter(idx => idx !== -1);
    
    console.log("Root cause column indices found:", rootCauseIndices);
    console.log("Root cause headers:", rootCauseIndices.map(i => headers[i]));

    // Scan rows for matches across all root cause columns
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r] || [];
      for (let ci of rootCauseIndices) {
        const val = row[ci];
        if (val === undefined || val === null || String(val).trim() === "") continue;
        const s = String(val).trim().toLowerCase();

        // Match by ID first
        const byId = attributes.find(a => String(a.id).toLowerCase() === s);
        if (byId) {
          attrCounts[byId.id] = (attrCounts[byId.id] || 0) + 1;
          console.log(`Matched attribute by ID: ${byId.id} (${byId.name}) with value '${val}'`);
          continue;
        }

        // Then by name (case-insensitive)
        const byName = attributes.find(a => String(a.name || "").toLowerCase() === s);
        if (byName) {
          attrCounts[byName.id] = (attrCounts[byName.id] || 0) + 1;
          console.log(`Matched attribute by name: ${byName.id} (${byName.name}) with value '${val}'`);
        }
      }
    }

    // Update each attribute's count in the database
    for (const attrId in attrCounts) {
      await pool.query(
        "UPDATE attributes SET count = $1 WHERE id = $2",
        [attrCounts[attrId], attrId]
      );
    }
    
    console.log("Attribute counts updated successfully:", attrCounts);
  } catch (err) {
    console.error("Error updating attribute counts:", err);
    // Don't throw error as this is supplementary functionality
  }
}

function parseNullableNumber(v) {
  if (v === null || v === undefined || String(v).trim() === "" || String(v).trim().toLowerCase() === "null") return null;
  const n = Number(v);
  return Number.isNaN(n) ? NaN : n;
}

function isValidDateString(s) {
  if (s === null || s === undefined || String(s).trim() === "") return false;
  const t = Date.parse(String(s));
  return !Number.isNaN(t);
}

function mapKey(key) {
  const map = {
    name: "name",
    description: "description",
    owner: "owner",
    action: "action",
    presentValue: "present_value",
    targetValue: "target_value",
    targetLowerValue: "target_lower_value",
    targetUpperValue: "target_upper_value",
    unit: "unit",
    deadline: "deadline",
    targetRevisionDate: "target_revision_date",
    category: "category",
    breakdownCount: "breakdown_count"
  };
  return map[key] || key;
}

function mapKpiToFrontend(kpi) {
  return {
    id: kpi.id,
    plantId: kpi.plant_id,
    name: kpi.name,
    description: kpi.description || null,
    owner: kpi.owner || null,
    action: kpi.action || null,
    presentValue: kpi.present_value,
    targetValue: kpi.target_value,
    targetLowerValue: kpi.target_lower_value,
    targetUpperValue: kpi.target_upper_value,
    unit: kpi.unit || null,
    deadline: formatDateSafely(kpi.deadline),
    targetRevisionDate: formatDateSafely(kpi.target_revision_date),
    category: kpi.category || null,
    breakdownCount: kpi.breakdown_count || 0,
    createdAt: kpi.created_at ? (kpi.created_at instanceof Date ? kpi.created_at.toISOString() : kpi.created_at) : null,
    dataFile: kpi.data_file || null,
  };
}

function mapDbChartToFrontend(r) {
  return {
    id: r.id,
    name: r.name,
    config: {
      chartType: r.chart_type,
      xHeader: r.x_header || "",
      yHeaders: Array.isArray(r.y_headers) ? r.y_headers : [],
      dateFrom: formatDateSafely(r.date_from),
      dateTo: formatDateSafely(r.date_to),
      overlayLineOnBar: !!r.overlay_line_on_bar
    },
    createdAt: r.created_at ? (r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at) : null,
    updatedAt: r.updated_at ? (r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at) : null
  };
}

/* ----------------- ATTRIBUTES ROUTES ----------------- */

/* Get all attributes for a KPI */
router.get("/:kpiId/attributes", async (req, res) => {
  try {
    const { kpiId } = req.params;
    const kpiRes = await pool.query("SELECT id FROM kpis WHERE id = $1", [kpiId]);
    if (kpiRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const q = "SELECT id, kpi_id, name, count FROM attributes WHERE kpi_id = $1 ORDER BY id";
    const result = await pool.query(q, [kpiId]);
    res.json(result.rows.map(r => ({ id: r.id, name: r.name, count: r.count })));
  } catch (err) {
    console.error("GET /kpis/:kpiId/attributes error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* Get single attribute by id for a KPI */
router.get("/:kpiId/attributes/:attrId", async (req, res) => {
  try {
    const { kpiId, attrId } = req.params;
    const q = "SELECT id, kpi_id, name, count FROM attributes WHERE id = $1 AND kpi_id = $2";
    const result = await pool.query(q, [attrId, kpiId]);
    if (result.rows.length === 0) return res.status(404).json({ error: "Attribute not found" });
    const r = result.rows[0];
    res.json({ id: r.id, name: r.name, count: r.count });
  } catch (err) {
    console.error("GET /kpis/:kpiId/attributes/:attrId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* Add attribute to KPI */
router.post("/:kpiId/attributes", async (req, res) => {
  try {
    const { kpiId } = req.params;
    const { name, count } = req.body;

    if (!name || String(name).trim() === "") return res.status(400).json({ error: "attribute name required" });

    const kpiRes = await pool.query("SELECT id, data_file FROM kpis WHERE id = $1", [kpiId]);
    if (kpiRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    let c = 0;
    if (count !== undefined) {
      const n = Number(count);
      if (!Number.isInteger(n) || n < 0) return res.status(400).json({ error: "count must be a non-negative integer" });
      c = n;
    }

    const id = `attr_${uuidv4()}`;
    const insertSql = `INSERT INTO attributes (id, kpi_id, name, count) VALUES ($1, $2, $3, $4) RETURNING id, kpi_id, name, count`;
    const insertRes = await pool.query(insertSql, [id, kpiId, String(name).trim(), c]);
    
    // If no initial count was provided, scan existing data to calculate count
    if (count === undefined) {
      try {
        const dataFile = kpiRes.rows[0].data_file;
        if (dataFile) {
          const dataFileAbsolute = path.resolve(dataFile);
          const currentData = await fs.readFile(dataFileAbsolute, "utf-8");
          const parsed = JSON.parse(currentData);
          
          if (Array.isArray(parsed.headers) && Array.isArray(parsed.rows)) {
            console.log(`Scanning data for new attribute '${name}' in KPI ${kpiId}`);
            console.log(`Data has ${parsed.headers.length} headers and ${parsed.rows.length} rows`);
            
            // Update counts for the newly added attribute by scanning existing data
            await updateAttributeCounts(kpiId, parsed.headers, parsed.rows);
            
            // Small delay to ensure database update propagation
            await new Promise(resolve => setTimeout(resolve, 100));
            
            // Fetch the updated attribute to return the correct count
            const updatedAttrRes = await pool.query(
              "SELECT id, kpi_id, name, count FROM attributes WHERE id = $1", 
              [id]
            );
            if (updatedAttrRes.rowCount > 0) {
              console.log(`Attribute count updated to ${updatedAttrRes.rows[0].count}`);
              return res.status(201).json(updatedAttrRes.rows[0]);
            }
          } else {
            console.log("No valid data found in file, returning attribute with initial count");
          }
        }
      } catch (dataErr) {
        console.warn("Failed to update attribute count from existing data:", dataErr.message);
        console.warn("Stack trace:", dataErr.stack);
        // Continue with original response if data scanning fails
      }
    }

    res.status(201).json(insertRes.rows[0]);
  } catch (err) {
    console.error("POST /kpis/:kpiId/attributes error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* Update attribute */
router.put("/:kpiId/attributes/:attrId", async (req, res) => {
  try {
    const { kpiId, attrId } = req.params;
    const { name, count } = req.body;

    const kpiRes = await pool.query("SELECT id FROM kpis WHERE id = $1", [kpiId]);
    if (kpiRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const existing = await pool.query("SELECT id, name, count FROM attributes WHERE id = $1 AND kpi_id = $2", [attrId, kpiId]);
    if (existing.rowCount === 0) return res.status(404).json({ error: "Attribute not found" });

    const updates = [];
    const params = [];
    let idx = 1;

    if (name !== undefined) {
      if (!String(name).trim()) return res.status(400).json({ error: "attribute name cannot be empty" });
      updates.push(`name = $${idx++}`);
      params.push(String(name).trim());
    }

    if (count !== undefined) {
      const n = Number(count);
      if (!Number.isInteger(n) || n < 0) return res.status(400).json({ error: "count must be a non-negative integer" });
      updates.push(`count = $${idx++}`);
      params.push(n);
    }

    if (updates.length === 0) {
      return res.json(existing.rows[0]);
    }

    params.push(attrId, kpiId);
    const sql = `UPDATE attributes SET ${updates.join(", ")} WHERE id = $${idx++} AND kpi_id = $${idx} RETURNING id, kpi_id, name, count`;
    const updated = await pool.query(sql, params);
    res.json(updated.rows[0]);
  } catch (err) {
    console.error("PUT /kpis/:kpiId/attributes/:attrId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* Delete attribute */
router.delete("/:kpiId/attributes/:attrId", async (req, res) => {
  try {
    const { kpiId, attrId } = req.params;
    const delRes = await pool.query("DELETE FROM attributes WHERE id = $1 AND kpi_id = $2 RETURNING id", [attrId, kpiId]);

    if (delRes.rowCount === 0) {
      const kpiRes = await pool.query("SELECT id FROM kpis WHERE id = $1", [kpiId]);
      if (kpiRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });
      return res.status(404).json({ error: "Attribute not found" });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("DELETE /kpis/:kpiId/attributes/:attrId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- GET KPIs for a plant ----------------- */
router.get("/plant/:plantId", async (req, res) => {
  try {
    const { plantId } = req.params;
    const result = await pool.query(
      "SELECT * FROM kpis WHERE plant_id=$1 ORDER BY created_at ASC",
      [plantId]
    );
    res.json(result.rows.map(mapKpiToFrontend));
  } catch (err) {
    console.error("GET /kpis/plant/:plantId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- GET KPI by id (returns KPI + children) ----------------- */
router.get("/:kpiId", async (req, res) => {
  try {
    const { kpiId } = req.params;

    const kpiRes = await pool.query("SELECT * FROM kpis WHERE id=$1", [kpiId]);
    if (kpiRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });
    const kpi = mapKpiToFrontend(kpiRes.rows[0]);

    // Fetch children in parallel
    const [attrsRes, actionsRes, chartsRes, revsRes] = await Promise.all([
      pool.query("SELECT id, name, count FROM attributes WHERE kpi_id=$1 ORDER BY id", [kpiId]),
      pool.query("SELECT id, action_plan_no, planning_date, description, responsibility, planned_completion_date, actual_completion_date, current_status, created_at, updated_at FROM actions WHERE kpi_id=$1 ORDER BY action_plan_no", [kpiId]),
      pool.query("SELECT id, name, chart_type, x_header, y_headers, date_from, date_to, overlay_line_on_bar, created_at, updated_at FROM charts WHERE kpi_id=$1 ORDER BY created_at", [kpiId]),
      pool.query("SELECT id, target_value, target_lower_value, target_upper_value, revision_date, created_at FROM target_revisions WHERE kpi_id=$1 ORDER BY revision_date", [kpiId])
    ]);

    kpi.attributes = attrsRes.rows.map(r => ({ id: r.id, name: r.name, count: r.count }));
    kpi.actions = actionsRes.rows.map(r => ({
      id: r.id,
      actionPlanNo: r.action_plan_no,
      planningDate: formatDateSafely(r.planning_date),
      description: r.description,
      responsibility: r.responsibility || "",
      plannedCompletionDate: formatDateSafely(r.planned_completion_date),
      actualCompletionDate: formatDateSafely(r.actual_completion_date),
      currentStatus: r.current_status || "Planned",
      createdAt: r.created_at ? (r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at) : null,
      updatedAt: r.updated_at ? (r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at) : null
    }));
    kpi.charts = chartsRes.rows.map(mapDbChartToFrontend);
    kpi.targetRevisions = revsRes.rows.map(r => ({
      id: r.id,
      targetValue: r.target_value,
      targetLowerValue: r.target_lower_value,
      targetUpperValue: r.target_upper_value,
      revisionDate: formatDateSafely(r.revision_date),
      createdAt: r.created_at ? (r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at) : null
    }));

    res.json(kpi);
  } catch (err) {
    console.error("GET /kpis/:kpiId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- Action Plans: GET / POST / PUT / DELETE (DB-backed) ----------------- */

/* GET actions for a KPI */
router.get("/:kpiId/actions", async (req, res) => {
  try {
    const { kpiId } = req.params;

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const sql = `
      SELECT id, action_plan_no, planning_date, description, responsibility, 
             planned_completion_date, actual_completion_date, current_status, 
             created_at, updated_at
      FROM actions
      WHERE kpi_id=$1
      ORDER BY action_plan_no ASC
    `;
    const { rows } = await pool.query(sql, [kpiId]);

    const actions = rows.map(r => ({
      id: r.id,
      actionPlanNo: r.action_plan_no,
      planningDate: formatDateSafely(r.planning_date),
      description: r.description,
      responsibility: r.responsibility || "",
      plannedCompletionDate: formatDateSafely(r.planned_completion_date),
      actualCompletionDate: formatDateSafely(r.actual_completion_date),
      currentStatus: r.current_status || "Planned",
      createdAt: r.created_at ? (r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at) : null,
      updatedAt: r.updated_at ? (r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at) : null
    }));

    res.json(actions);
  } catch (err) {
    console.error("GET /kpis/:kpiId/actions error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* POST create new action for KPI */
router.post("/:kpiId/actions", async (req, res) => {
  try {
    const { kpiId } = req.params;
    const { planningDate, description, responsibility, plannedCompletionDate, actualCompletionDate, currentStatus } = req.body;

    if (!description || String(description).trim() === "") return res.status(400).json({ error: "description required" });

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    // Validate dates
    if (planningDate && !isValidDateString(planningDate)) {
      return res.status(400).json({ error: "planningDate must be a valid date (YYYY-MM-DD)" });
    }
    if (plannedCompletionDate && !isValidDateString(plannedCompletionDate)) {
      return res.status(400).json({ error: "plannedCompletionDate must be a valid date (YYYY-MM-DD)" });
    }
    if (actualCompletionDate && !isValidDateString(actualCompletionDate)) {
      return res.status(400).json({ error: "actualCompletionDate must be a valid date (YYYY-MM-DD)" });
    }

    const id = `action_${uuidv4()}`;
    const now = new Date().toISOString();

    const sql = `
      INSERT INTO actions (id, kpi_id, planning_date, description, responsibility, 
                          planned_completion_date, actual_completion_date, current_status, 
                          created_at, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)
      RETURNING id, action_plan_no, planning_date, description, responsibility, 
                planned_completion_date, actual_completion_date, current_status, 
                created_at, updated_at
    `;
    const values = [
      id,
      kpiId,
      planningDate ? String(planningDate) : null,
      String(description).trim(),
      responsibility ? String(responsibility) : null,
      plannedCompletionDate ? String(plannedCompletionDate) : null,
      actualCompletionDate ? String(actualCompletionDate) : null,
      currentStatus ? String(currentStatus) : "Planned",
      now
    ];

    const { rows } = await pool.query(sql, values);
    const r = rows[0];
    const action = {
      id: r.id,
      actionPlanNo: r.action_plan_no,
      planningDate: formatDateSafely(r.planning_date),
      description: r.description,
      responsibility: r.responsibility || "",
      plannedCompletionDate: formatDateSafely(r.planned_completion_date),
      actualCompletionDate: formatDateSafely(r.actual_completion_date),
      currentStatus: r.current_status || "Planned",
      createdAt: r.created_at ? (r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at) : now,
      updatedAt: r.updated_at ? (r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at) : now
    };

    res.status(201).json(action);
  } catch (err) {
    console.error("POST /kpis/:kpiId/actions error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* PUT update an action */
router.put("/:kpiId/actions/:actionId", async (req, res) => {
  try {
    const { kpiId, actionId } = req.params;
    const { planningDate, description, responsibility, plannedCompletionDate, actualCompletionDate, currentStatus } = req.body;

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const fields = [];
    const values = [];
    let idx = 1;

    if (planningDate !== undefined) {
      if (planningDate && !isValidDateString(planningDate)) {
        return res.status(400).json({ error: "planningDate must be a valid date (YYYY-MM-DD)" });
      }
      fields.push(`planning_date=$${idx++}`);
      values.push(planningDate || null);
    }
    if (description !== undefined) {
      if (!String(description).trim()) return res.status(400).json({ error: "description cannot be empty" });
      fields.push(`description=$${idx++}`);
      values.push(String(description).trim());
    }
    if (responsibility !== undefined) {
      fields.push(`responsibility=$${idx++}`);
      values.push(responsibility || null);
    }
    if (plannedCompletionDate !== undefined) {
      if (plannedCompletionDate && !isValidDateString(plannedCompletionDate)) {
        return res.status(400).json({ error: "plannedCompletionDate must be a valid date (YYYY-MM-DD)" });
      }
      fields.push(`planned_completion_date=$${idx++}`);
      values.push(plannedCompletionDate || null);
    }
    if (actualCompletionDate !== undefined) {
      if (actualCompletionDate && !isValidDateString(actualCompletionDate)) {
        return res.status(400).json({ error: "actualCompletionDate must be a valid date (YYYY-MM-DD)" });
      }
      fields.push(`actual_completion_date=$${idx++}`);
      values.push(actualCompletionDate || null);
    }
    if (currentStatus !== undefined) {
      fields.push(`current_status=$${idx++}`);
      values.push(currentStatus || "Planned");
    }

    if (fields.length === 0) return res.status(400).json({ error: "No fields to update" });

    fields.push(`updated_at=$${idx++}`);
    values.push(new Date().toISOString());

    values.push(actionId);
    const sql = `UPDATE actions SET ${fields.join(", ")} WHERE id=$${idx} 
                 RETURNING id, action_plan_no, planning_date, description, responsibility, 
                           planned_completion_date, actual_completion_date, current_status, 
                           created_at, updated_at`;
    const { rows } = await pool.query(sql, values);
    if (rows.length === 0) return res.status(404).json({ error: "Action not found" });

    const r = rows[0];
    const action = {
      id: r.id,
      actionPlanNo: r.action_plan_no,
      planningDate: formatDateSafely(r.planning_date),
      description: r.description,
      responsibility: r.responsibility || "",
      plannedCompletionDate: formatDateSafely(r.planned_completion_date),
      actualCompletionDate: formatDateSafely(r.actual_completion_date),
      currentStatus: r.current_status || "Planned",
      createdAt: r.created_at ? (r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at) : null,
      updatedAt: r.updated_at ? (r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at) : null
    };

    res.json(action);
  } catch (err) {
    console.error("PUT /kpis/:kpiId/actions/:actionId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* DELETE an action */
router.delete("/:kpiId/actions/:actionId", async (req, res) => {
  try {
    const { kpiId, actionId } = req.params;

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const sql = `DELETE FROM actions WHERE id=$1 RETURNING id`;
    const { rows } = await pool.query(sql, [actionId]);

    if (rows.length === 0) return res.status(404).json({ error: "Action not found" });

    res.json({ success: true });
  } catch (err) {
    console.error("DELETE /kpis/:kpiId/actions/:actionId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- Target Revisions CRUD (DB-backed) ----------------- */

/* GET revisions for KPI */
router.get("/:kpiId/revisions", async (req, res) => {
  try {
    const { kpiId } = req.params;

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const sql = `
      SELECT id, target_value, target_lower_value, target_upper_value, revision_date, created_at
      FROM target_revisions
      WHERE kpi_id = $1
      ORDER BY revision_date NULLS LAST, created_at ASC
    `;
    const { rows } = await pool.query(sql, [kpiId]);

    const revisions = rows.map(r => ({
      id: r.id,
      targetValue: r.target_value,
      targetLowerValue: r.target_lower_value,
      targetUpperValue: r.target_upper_value,
      revisionDate: formatDateSafely(r.revision_date),
      createdAt: r.created_at ? (r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at) : null
    }));

    res.json(revisions);
  } catch (err) {
    console.error("GET /kpis/:kpiId/revisions error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* POST create new revision for KPI */
router.post("/:kpiId/revisions", async (req, res) => {
  try {
    const { kpiId } = req.params;
    const { targetValue, targetLowerValue, targetUpperValue, revisionDate } = req.body;

    function parseMaybeNumber(v) {
      if (v === undefined) return undefined;
      if (v === null || String(v).trim() === "") return null;
      const n = Number(v);
      return Number.isNaN(n) ? NaN : n;
    }

    const tv = parseMaybeNumber(targetValue);
    const tl = parseMaybeNumber(targetLowerValue);
    const tu = parseMaybeNumber(targetUpperValue);

    if (tv !== undefined && Number.isNaN(tv)) return res.status(400).json({ error: "targetValue must be numeric or null" });
    if (tl !== undefined && Number.isNaN(tl)) return res.status(400).json({ error: "targetLowerValue must be numeric or null" });
    if (tu !== undefined && Number.isNaN(tu)) return res.status(400).json({ error: "targetUpperValue must be numeric or null" });

    if (revisionDate !== undefined && revisionDate !== null && String(revisionDate).trim() !== "" && !isValidDateString(revisionDate)) {
      return res.status(400).json({ error: "revisionDate must be a valid date (YYYY-MM-DD or ISO) or null" });
    }

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const id = `rev_${uuidv4()}`;
    const createdAt = new Date().toISOString();

    const sql = `
      INSERT INTO target_revisions (
        id, kpi_id, target_value, target_lower_value, target_upper_value, revision_date, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7)
      RETURNING id, target_value, target_lower_value, target_upper_value, revision_date, created_at
    `;

    const values = [
      id,
      kpiId,
      tv === undefined ? null : tv,
      tl === undefined ? null : tl,
      tu === undefined ? null : tu,
      revisionDate ? String(revisionDate) : null,
      createdAt
    ];

    const { rows } = await pool.query(sql, values);
    const r = rows[0];

    const rev = {
      id: r.id,
      targetValue: r.target_value,
      targetLowerValue: r.target_lower_value,
      targetUpperValue: r.target_upper_value,
      revisionDate: formatDateSafely(r.revision_date),
      createdAt: r.created_at ? (r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at) : createdAt
    };

    res.status(201).json(rev);
  } catch (err) {
    console.error("POST /kpis/:kpiId/revisions error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* DELETE a revision */
router.delete("/:kpiId/revisions/:revId", async (req, res) => {
  try {
    const { kpiId, revId } = req.params;

    const delRes = await pool.query("DELETE FROM target_revisions WHERE id = $1 AND kpi_id = $2 RETURNING id", [revId, kpiId]);

    if (delRes.rowCount === 0) {
      const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
      if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });
      return res.status(404).json({ error: "Revision not found" });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("DELETE /kpis/:kpiId/revisions/:revId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- Chart configs: GET / POST / PUT / DELETE (DB-backed, typed columns) ----------------- */
router.get("/:kpiId/charts", async (req, res) => {
  try {
    const { kpiId } = req.params;

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const sql = `
      SELECT id, name, chart_type, x_header, y_headers, date_from, date_to, overlay_line_on_bar, created_at, updated_at
      FROM charts
      WHERE kpi_id = $1
      ORDER BY created_at ASC
    `;
    const { rows } = await pool.query(sql, [kpiId]);

    res.json(rows.map(mapDbChartToFrontend));
  } catch (err) {
    console.error("GET /kpis/:kpiId/charts error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

router.get("/:kpiId/charts/:chartId", async (req, res) => {
  try {
    const { kpiId, chartId } = req.params;

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const sql = `
      SELECT id, name, chart_type, x_header, y_headers, date_from, date_to, overlay_line_on_bar, created_at, updated_at
      FROM charts
      WHERE id = $1 AND kpi_id = $2
    `;
    const { rows } = await pool.query(sql, [chartId, kpiId]);
    if (rows.length === 0) return res.status(404).json({ error: "Chart not found" });

    res.json(mapDbChartToFrontend(rows[0]));
  } catch (err) {
    console.error("GET /kpis/:kpiId/charts/:chartId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

router.post("/:kpiId/charts", async (req, res) => {
  try {
    const { kpiId } = req.params;
    const { name, config } = req.body;

    if (!name || !String(name).trim()) return res.status(400).json({ error: "name required" });
    if (!config || typeof config !== "object") return res.status(400).json({ error: "config object required" });

    const { chartType, xHeader, yHeaders, dateFrom, dateTo, overlayLineOnBar } = config;

    if (!chartType || !String(chartType).trim()) return res.status(400).json({ error: "config.chartType required" });

    if (dateFrom && !isValidDateString(dateFrom)) return res.status(400).json({ error: "config.dateFrom must be a valid date (YYYY-MM-DD or ISO) or null" });
    if (dateTo && !isValidDateString(dateTo)) return res.status(400).json({ error: "config.dateTo must be a valid date (YYYY-MM-DD or ISO) or null" });

    let yHeadersArr = [];
    if (yHeaders !== undefined && yHeaders !== null) {
      if (!Array.isArray(yHeaders)) return res.status(400).json({ error: "config.yHeaders must be an array" });
      yHeadersArr = yHeaders.map(h => String(h));
    }

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const id = `chart_${uuidv4()}`;
    const now = new Date().toISOString();

    const sql = `
      INSERT INTO charts
        (id, kpi_id, name, chart_type, x_header, y_headers, date_from, date_to, overlay_line_on_bar, created_at, updated_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)
      RETURNING id, name, chart_type, x_header, y_headers, date_from, date_to, overlay_line_on_bar, created_at, updated_at
    `;

    const values = [
      id,
      kpiId,
      String(name).trim(),
      String(chartType).trim(),
      xHeader ? String(xHeader) : null,
      yHeadersArr,
      dateFrom ? String(dateFrom).slice(0,10) : null,
      dateTo ? String(dateTo).slice(0,10) : null,
      overlayLineOnBar ? true : false,
      now
    ];

    const { rows } = await pool.query(sql, values);
    const created = rows[0];
    res.status(201).json(mapDbChartToFrontend(created));
  } catch (err) {
    console.error("POST /kpis/:kpiId/charts error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

router.put("/:kpiId/charts/:chartId", async (req, res) => {
  try {
    const { kpiId, chartId } = req.params;
    const { name, config } = req.body;

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const chartCheck = await pool.query("SELECT id FROM charts WHERE id=$1 AND kpi_id=$2", [chartId, kpiId]);
    if (chartCheck.rowCount === 0) return res.status(404).json({ error: "Chart not found" });

    const updates = [];
    const params = [];
    let idx = 1;

    if (name !== undefined) {
      if (!String(name).trim()) return res.status(400).json({ error: "name cannot be empty" });
      updates.push(`name = $${idx++}`);
      params.push(String(name).trim());
    }

    if (config !== undefined) {
      if (typeof config !== "object" || config === null) return res.status(400).json({ error: "config must be an object" });

      if (config.chartType !== undefined) {
        if (!String(config.chartType).trim()) return res.status(400).json({ error: "config.chartType cannot be empty" });
        updates.push(`chart_type = $${idx++}`);
        params.push(String(config.chartType).trim());
      }
      if (config.xHeader !== undefined) {
        updates.push(`x_header = $${idx++}`);
        params.push(config.xHeader ? String(config.xHeader) : null);
      }
      if (config.yHeaders !== undefined) {
        if (!Array.isArray(config.yHeaders)) return res.status(400).json({ error: "config.yHeaders must be an array" });
        updates.push(`y_headers = $${idx++}`);
        params.push(config.yHeaders.map(h => String(h)));
      }
      if (config.dateFrom !== undefined) {
        if (config.dateFrom && !isValidDateString(config.dateFrom)) return res.status(400).json({ error: "config.dateFrom must be a valid date or null" });
        updates.push(`date_from = $${idx++}`);
        params.push(config.dateFrom ? String(config.dateFrom).slice(0,10) : null);
      }
      if (config.dateTo !== undefined) {
        if (config.dateTo && !isValidDateString(config.dateTo)) return res.status(400).json({ error: "config.dateTo must be a valid date or null" });
        updates.push(`date_to = $${idx++}`);
        params.push(config.dateTo ? String(config.dateTo).slice(0,10) : null);
      }
      if (config.overlayLineOnBar !== undefined) {
        updates.push(`overlay_line_on_bar = $${idx++}`);
        params.push(!!config.overlayLineOnBar);
      }
    }

    if (updates.length === 0) return res.status(400).json({ error: "No fields to update" });

    updates.push(`updated_at = $${idx++}`);
    params.push(new Date().toISOString());

    params.push(chartId, kpiId);
    const sql = `UPDATE charts SET ${updates.join(", ")} WHERE id = $${idx++} AND kpi_id = $${idx} RETURNING id, name, chart_type, x_header, y_headers, date_from, date_to, overlay_line_on_bar, created_at, updated_at`;

    const { rows } = await pool.query(sql, params);
    if (rows.length === 0) return res.status(404).json({ error: "Chart not found after update" });

    res.json(mapDbChartToFrontend(rows[0]));
  } catch (err) {
    console.error("PUT /kpis/:kpiId/charts/:chartId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

router.delete("/:kpiId/charts/:chartId", async (req, res) => {
  try {
    const { kpiId, chartId } = req.params;

    const kpiCheck = await pool.query("SELECT 1 FROM kpis WHERE id=$1", [kpiId]);
    if (kpiCheck.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const sql = `DELETE FROM charts WHERE id=$1 AND kpi_id=$2 RETURNING id`;
    const { rows } = await pool.query(sql, [chartId, kpiId]);
    if (rows.length === 0) return res.status(404).json({ error: "Chart not found" });

    res.json({ success: true });
  } catch (err) {
    console.error("DELETE /kpis/:kpiId/charts/:chartId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- Create KPI for a plant ----------------- */
router.post("/plant/:plantId", upload.single('photo'), async (req, res) => {
  try {
    const { plantId } = req.params;
    const {
      name,
      description,
      owner,
      action,
      presentValue,
      targetValue,
      targetLowerValue,
      targetUpperValue,
      unit,
      deadline,
      targetRevisionDate,
      category,
      breakdownCount
    } = req.body;

    if (!name || String(name).trim() === "") return res.status(400).json({ error: "name required" });
    if (!unit || String(unit).trim() === "") return res.status(400).json({ error: "unit required" });
    if (!owner || String(owner).trim() === "") return res.status(400).json({ error: "owner required" });

    const pv = parseNullableNumber(presentValue);
    const tv = parseNullableNumber(targetValue);
    const tl = parseNullableNumber(targetLowerValue);
    const tu = parseNullableNumber(targetUpperValue);
    if ([pv, tv, tl, tu].some(v => Number.isNaN(v))) return res.status(400).json({ error: "present/target values must be numeric or empty" });

    if (deadline && !isValidDateString(deadline)) return res.status(400).json({ error: "deadline must be valid date" });
    if (targetRevisionDate && !isValidDateString(targetRevisionDate)) return res.status(400).json({ error: "targetRevisionDate must be valid date" });

    await fs.mkdir(UPLOADS_DIR, { recursive: true });

    const id = `kpi_${uuidv4()}`;
    const createdAt = new Date().toISOString();

    const dataFileRelative = path.join("data", "uploads", `${id}.json`);
    const dataFileAbsolute = path.resolve(dataFileRelative);
    const initialDataFileContent = { kpiId: id, uploadedAt: createdAt, headers: [], rows: [] };
    await fs.writeFile(dataFileAbsolute, JSON.stringify(initialDataFileContent, null, 2), "utf-8");

    // Handle photo data if provided
    let photoData = null;
    if (req.file) {
      // Ensure we have a proper Buffer
      photoData = Buffer.isBuffer(req.file.buffer) ? req.file.buffer : Buffer.from(req.file.buffer);
    }

    let insertSql, values;
    
    if (photoData) {
      insertSql = `
        INSERT INTO kpis (
          id, plant_id, name, description, owner, action,
          present_value, target_value, target_lower_value, target_upper_value,
          unit, deadline, target_revision_date, category, breakdown_count,
          created_at, data_file, photo
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18
        ) RETURNING *;
      `;
      values = [
        id, plantId, String(name).trim(), description || null, owner || null, action || null,
        pv, tv, tl, tu, unit || null, deadline || null, targetRevisionDate || null,
        category || null, Number.isInteger(breakdownCount) ? breakdownCount : 0,
        createdAt, dataFileRelative, photoData
      ];
    } else {
      insertSql = `
        INSERT INTO kpis (
          id, plant_id, name, description, owner, action,
          present_value, target_value, target_lower_value, target_upper_value,
          unit, deadline, target_revision_date, category, breakdown_count,
          created_at, data_file
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17
        ) RETURNING *;
      `;
      values = [
        id, plantId, String(name).trim(), description || null, owner || null, action || null,
        pv, tv, tl, tu, unit || null, deadline || null, targetRevisionDate || null,
        category || null, Number.isInteger(breakdownCount) ? breakdownCount : 0,
        createdAt, dataFileRelative
      ];
    }

    const result = await pool.query(insertSql, values);
    res.status(201).json(mapKpiToFrontend(result.rows[0]));
  } catch (err) {
    console.error("POST /kpis/plant/:plantId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- Update KPI metadata ----------------- */
router.put("/:kpiId", async (req, res) => {
  try {
    const { kpiId } = req.params;
    const fields = req.body;

    // Validate required fields if they are being updated
    if (fields.name !== undefined && (!fields.name || String(fields.name).trim() === "")) {
      return res.status(400).json({ error: "name required" });
    }
    if (fields.unit !== undefined && (!fields.unit || String(fields.unit).trim() === "")) {
      return res.status(400).json({ error: "unit required" });
    }
    if (fields.owner !== undefined && (!fields.owner || String(fields.owner).trim() === "")) {
      return res.status(400).json({ error: "owner required" });
    }

    const allowed = [
      "name","description","owner","action","presentValue","targetValue",
      "targetLowerValue","targetUpperValue","unit","deadline","targetRevisionDate",
      "category","breakdownCount"
    ];

    const updates = [];
    const values = [];
    let idx = 1;

    for (const key of allowed) {
      if (fields[key] !== undefined) {
        let val = fields[key];
        if (["presentValue","targetValue","targetLowerValue","targetUpperValue"].includes(key)) val = parseNullableNumber(val);
        if (["deadline","targetRevisionDate"].includes(key) && val !== null && val !== undefined && !isValidDateString(val)) {
          return res.status(400).json({ error: `${key} must be a valid date string` });
        }
        if (key === "breakdownCount") val = Number.isInteger(val) ? val : 0;
        updates.push(`${mapKey(key)}=$${idx}`);
        values.push(val);
        idx++;
      }
    }

    if (updates.length === 0) return res.status(400).json({ error: "No valid fields to update" });

    const sql = `UPDATE kpis SET ${updates.join(", ")} WHERE id=$${idx} RETURNING *`;
    values.push(kpiId);

    const result = await pool.query(sql, values);
    if (result.rows.length === 0) return res.status(404).json({ error: "KPI not found" });
    res.json(mapKpiToFrontend(result.rows[0]));
  } catch (err) {
    console.error("PUT /kpis/:kpiId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- Upload photo for existing KPI ----------------- */
router.post("/:kpiId/photo", upload.single("photo"), async (req, res) => {
  try {
    const { kpiId } = req.params;
    
    // Check if KPI exists
    const kpiRes = await pool.query("SELECT id FROM kpis WHERE id = $1", [kpiId]);
    if (kpiRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });
    
    // Check if photo was uploaded
    if (!req.file) return res.status(400).json({ error: "No photo file provided" });
    
    // Get the photo buffer
    const photoData = Buffer.isBuffer(req.file.buffer) ? req.file.buffer : Buffer.from(req.file.buffer);
    
    // Update the KPI with the photo data
    const updateRes = await pool.query(
      "UPDATE kpis SET photo = $1 WHERE id = $2 RETURNING id",
      [photoData, kpiId]
    );
    
    if (updateRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });
    
    res.json({ success: true, message: "Photo uploaded successfully" });
  } catch (err) {
    console.error("POST /kpis/:kpiId/photo error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- DELETE KPI ----------------- */
router.delete("/:kpiId", async (req, res) => {
  try {
    const { kpiId } = req.params;
    const result = await pool.query("DELETE FROM kpis WHERE id=$1 RETURNING *", [kpiId]);
    if (result.rows.length === 0) return res.status(404).json({ error: "KPI not found" });

    const dataFile = result.rows[0].data_file;
    if (dataFile) {
      try { await fs.unlink(path.resolve(dataFile)); } 
      catch(e){ if(e.code!=="ENOENT") console.warn("Failed to delete JSON file", e.message); }
    }

    res.json({ success: true });
  } catch (err) {
    console.error("DELETE /kpis/:kpiId error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- Get KPI photo ----------------- */
router.get("/:kpiId/photo", async (req, res) => {
  try {
    const { kpiId } = req.params;
    
    const kpiRes = await pool.query("SELECT photo FROM kpis WHERE id = $1", [kpiId]);
    if (kpiRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });
    
    const photoData = kpiRes.rows[0].photo;
    if (!photoData) return res.status(404).json({ error: "No photo found for this KPI" });
    
    // Set the content type to image/jpeg (you might want to store the actual content type in the DB)
    res.set('Content-Type', 'image/jpeg');
    res.send(photoData);
  } catch (err) {
    console.error("GET /kpis/:kpiId/photo error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

/* ----------------- Update KPI data (headers and rows) ----------------- */
router.put("/:kpiId/data", async (req, res) => {
  try {
    const { kpiId } = req.params;
    const { headers, rows } = req.body;

    if (!Array.isArray(headers) || !Array.isArray(rows)) return res.status(400).json({ error: "headers and rows must be arrays" });

    const kpiRes = await pool.query("SELECT data_file FROM kpis WHERE id = $1", [kpiId]);
    if (kpiRes.rowCount === 0) return res.status(404).json({ error: "KPI not found" });

    const dataFile = kpiRes.rows[0].data_file;
    if (!dataFile) return res.status(400).json({ error: "No data file associated with KPI" });

    const dataFileAbsolute = path.resolve(dataFile);
    const currentData = await fs.readFile(dataFileAbsolute, "utf-8");
    const parsed = JSON.parse(currentData);

    parsed.headers = headers;
    parsed.rows = rows;
    parsed.updatedAt = new Date().toISOString();

    await fs.writeFile(dataFileAbsolute, JSON.stringify(parsed, null, 2), "utf-8");

    // Update attribute counts based on the new data
    await updateAttributeCounts(kpiId, headers, rows);

    res.json({ success: true });
  } catch (err) {
    console.error("PUT /kpis/:kpiId/data error", err.stack);
    res.status(500).json({ error: "Server error" });
  }
});

export default router;