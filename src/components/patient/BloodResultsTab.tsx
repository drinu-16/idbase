import { useEffect, useState, useMemo, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArrowUpRight, ArrowDownRight, ArrowRight, ChevronDown, ChevronRight, Plus, Trash2, ChevronsUpDown, X, Pencil, Search, Check, ArrowUpDown, Sparkles, Loader2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import FilterGroupManager from "@/components/patient/FilterGroupManager";
import MoveToGroupButton from "@/components/patient/MoveToGroupButton";

import { format } from "date-fns";
import { toast } from "sonner";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import type { Tables } from "@/integrations/supabase/types";

const DEFAULT_COMMON_TESTS = [
  "WBC", "Hb", "Plt", "Neutrophils", "Lymphocytes", "CRP", "ESR", "PCT",
  "Na", "K", "Urea", "Creatinine", "eGFR", "Albumin", "ALP", "ALT", "AST",
  "GGT", "Bilirubin", "LDH", "Calcium", "Phosphate", "Magnesium",
  "HbA1c", "Glucose", "Lactate", "Troponin", "BNP", "D-dimer", "Fibrinogen",
  "INR", "PT", "APTT", "Ferritin", "Iron", "TIBC", "Transferrin",
  "TSH", "Free T4", "Free T3", "Vitamin D", "Vitamin B12", "Folate",
  "Amylase", "Lipase", "CK", "Cortisol", "Procalcitonin",
];

type BloodResult = Tables<"blood_results">;

interface GroupedResult {
  test_name: string;
  unit: string | null;
  previous: number | null;
  latest: number | null;
  history: { id: string; value: number | null; date: string }[];
}

export default function BloodResultsTab({ patientId }: { patientId: string }) {
  const [grouped, setGrouped] = useState<GroupedResult[]>([]);
  const [ranges, setRanges] = useState<Record<string, { low: number | null; high: number | null }>>({});
  const [loading, setLoading] = useState(true);

  // Filter & sort state
  const [filterSearch, setFilterSearch] = useState("");
  const [selectedFilters, setSelectedFilters] = useState<Set<string>>(new Set());
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const [sortBy, setSortBy] = useState<"alpha" | "alpha-desc" | "improving" | "worsening" | "latest-date" | "oldest-date" | "abnormal">("alpha");
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  // Auto-sort state (persisted per patient)
  const groupsStorageKey = `clinical-groups-${patientId}`;
  const [autoSorting, setAutoSorting] = useState(false);
  const [clinicalGroups, setClinicalGroups] = useState<Record<string, string[]> | null>(() => {
    try {
      const saved = localStorage.getItem(groupsStorageKey);
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());

  const saveClinicalGroups = (groups: Record<string, string[]> | null) => {
    setClinicalGroups(groups);
    if (groups) {
      localStorage.setItem(groupsStorageKey, JSON.stringify(groups));
    } else {
      localStorage.removeItem(groupsStorageKey);
    }
  };

  // Fetch user overrides and apply to all patients' groups
  const fetchAndApplyOverrides = useCallback(async () => {
    const { data } = await supabase.from("blood_test_group_overrides" as any).select("test_name, group_name");
    if (!data || data.length === 0) return;
    const overrideMap: Record<string, string> = {};
    (data as any[]).forEach((o: any) => { overrideMap[o.test_name] = o.group_name; });
    return overrideMap;
  }, []);

  // Move a test between groups locally + persist
  const handleMoveTest = useCallback((testName: string, fromGroup: string, toGroup: string) => {
    if (!clinicalGroups) return;
    const updated = { ...clinicalGroups };

    // Remove from old group
    if (updated[fromGroup]) {
      updated[fromGroup] = updated[fromGroup].filter((t) => t !== testName);
      if (updated[fromGroup].length === 0) delete updated[fromGroup];
    }

    // Add to new group (create if needed)
    if (!updated[toGroup]) updated[toGroup] = [];
    if (!updated[toGroup].includes(testName)) {
      updated[toGroup].push(testName);
    }

    saveClinicalGroups(updated);

    // Also apply this override to all other patients' stored groups
    applyOverrideToAllPatients(testName, fromGroup, toGroup);
  }, [clinicalGroups]);

  const applyOverrideToAllPatients = (testName: string, _fromGroup: string, toGroup: string) => {
    // Scan localStorage for all clinical-groups-* keys and apply the override
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("clinical-groups-") || key === groupsStorageKey) continue;
      try {
        const groups = JSON.parse(localStorage.getItem(key) || "{}");
        // Find and remove test from its current group
        for (const gName of Object.keys(groups)) {
          groups[gName] = (groups[gName] as string[]).filter((t: string) => t !== testName);
          if (groups[gName].length === 0) delete groups[gName];
        }
        // Add to target group
        if (!groups[toGroup]) groups[toGroup] = [];
        if (!groups[toGroup].includes(testName)) groups[toGroup].push(testName);
        localStorage.setItem(key, JSON.stringify(groups));
      } catch { /* skip corrupted */ }
    }
  };

  const availableGroupNames = useMemo(() => {
    if (!clinicalGroups) return [];
    return Object.keys(clinicalGroups).sort();
  }, [clinicalGroups]);

  const toggleGroupCollapse = (groupName: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupName)) next.delete(groupName);
      else next.add(groupName);
      return next;
    });
  };

  const handleAutoSort = async () => {
    if (grouped.length === 0) {
      toast.error("No results to sort");
      return;
    }
    setAutoSorting(true);
    try {
      const testNames = grouped.map((g) => g.test_name);

      // Fetch user overrides to pass to AI
      const overrideMap = await fetchAndApplyOverrides();

      const { data, error } = await supabase.functions.invoke("auto-sort-bloods", {
        body: { test_names: testNames, overrides: overrideMap || {} },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      const renames: Record<string, string> = data.renames || {};
      const renameEntries = Object.entries(renames);

      if (renameEntries.length > 0) {
        for (const [oldName, newName] of renameEntries) {
          await supabase
            .from("blood_results")
            .update({ test_name: newName as string })
            .eq("patient_id", patientId)
            .eq("test_name", oldName);
        }
        toast.success(`Merged ${renameEntries.length} duplicate test name(s)`);
        fetchResults();
      }

      if (data.groups && Object.keys(data.groups).length > 0) {
        // Apply any user overrides on top of AI groups
        const finalGroups = { ...data.groups };
        if (overrideMap) {
          for (const [testName, targetGroup] of Object.entries(overrideMap)) {
            // Remove from wherever AI placed it
            for (const gName of Object.keys(finalGroups)) {
              finalGroups[gName] = finalGroups[gName].filter((t: string) => t !== testName);
              if (finalGroups[gName].length === 0) delete finalGroups[gName];
            }
            // Place in user's preferred group
            if (!finalGroups[targetGroup]) finalGroups[targetGroup] = [];
            if (!finalGroups[targetGroup].includes(testName)) {
              finalGroups[targetGroup].push(testName);
            }
          }
        }
        saveClinicalGroups(finalGroups);
        toast.success("Results grouped into clinical categories");
      }
    } catch (err: any) {
      toast.error(err.message || "Auto-sort failed");
    } finally {
      setAutoSorting(false);
    }
  };

  // Add dialog state
  const [open, setOpen] = useState(false);
  const [testName, setTestName] = useState("");
  const [testComboOpen, setTestComboOpen] = useState(false);
  const [resultValue, setResultValue] = useState("");
  const [collectedAt, setCollectedAt] = useState(format(new Date(), "yyyy-MM-dd"));
  const [collectedTime, setCollectedTime] = useState("");

  // Track removed dropdown items (persisted in localStorage per patient)
  const storageKey = `hidden-tests-${patientId}`;
  const [hiddenTests, setHiddenTests] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? new Set(JSON.parse(saved)) : new Set();
    } catch { return new Set(); }
  });

  const removeFromDropdown = (name: string) => {
    const next = new Set(hiddenTests);
    next.add(name);
    setHiddenTests(next);
    localStorage.setItem(storageKey, JSON.stringify(Array.from(next)));
  };

  // Build unique test names from existing data + common tests, minus hidden
  const allTestNames = useMemo(() => {
    const existing = grouped.map((g) => g.test_name);
    const combined = new Set([...DEFAULT_COMMON_TESTS, ...existing]);
    return Array.from(combined).filter((n) => !hiddenTests.has(n)).sort();
  }, [grouped, hiddenTests]);

  const fetchResults = () => {
    Promise.all([
      supabase
        .from("blood_results")
        .select("*")
        .eq("patient_id", patientId)
        .order("collected_at", { ascending: true }),
      supabase
        .from("blood_test_ranges")
        .select("test_name, range_low, range_high"),
    ]).then(([{ data }, { data: rangeData }]) => {
      const map: Record<string, GroupedResult> = {};
      (data || []).forEach((r) => {
        if (!map[r.test_name]) {
          map[r.test_name] = {
            test_name: r.test_name,
            unit: r.unit,
            previous: null,
            latest: r.result_value,
            history: [],
          };
        } else {
          map[r.test_name].previous = map[r.test_name].latest;
          map[r.test_name].latest = r.result_value;
        }
        map[r.test_name].history.push({
          id: r.id,
          value: r.result_value,
          date: r.collected_at,
        });
      });
      setGrouped(Object.values(map));

      // Build ranges lookup
      const rangeMap: Record<string, { low: number | null; high: number | null }> = {};
      (rangeData || []).forEach((r) => {
        rangeMap[r.test_name] = { low: r.range_low, high: r.range_high };
      });
      setRanges(rangeMap);

      setLoading(false);
    });
  };

  useEffect(() => { fetchResults(); }, [patientId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("blood_results").insert({
      patient_id: patientId,
      test_name: testName,
      result_value: resultValue ? parseFloat(resultValue) : null,
      unit: null,
      collected_at: collectedTime
        ? `${collectedAt || format(new Date(), "yyyy-MM-dd")}T${collectedTime}:00`
        : collectedAt || format(new Date(), "yyyy-MM-dd"),
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Result added");
      setOpen(false);
      setTestName(""); setResultValue(""); setCollectedAt(format(new Date(), "yyyy-MM-dd")); setCollectedTime("");
      fetchResults();
    }
  };

  const deleteResult = async (id: string) => {
    const { error } = await supabase.from("blood_results").delete().eq("id", id);
    if (error) toast.error(error.message);
    else fetchResults();
  };

  const renameTest = async (oldName: string, newName: string) => {
    if (!newName || newName === oldName) return;
    const { error } = await supabase
      .from("blood_results")
      .update({ test_name: newName })
      .eq("patient_id", patientId)
      .eq("test_name", oldName);
    if (error) toast.error(error.message);
    else { toast.success(`Renamed "${oldName}" → "${newName}"`); fetchResults(); }
  };

  // Range-aware trend coloring:
  // - If we have a range, color reflects whether value is moving toward or away from normal
  // - Green = moving toward range or within range; Red = moving away from range or out of range
  const getTrend = (previous: number | null, latest: number | null, testName?: string) => {
    if (previous === null || latest === null) return { icon: <ArrowRight className="h-4 w-4" />, color: "text-muted-foreground" };

    const range = testName ? ranges[testName] : undefined;
    const isUp = latest > previous;
    const isDown = latest < previous;
    const isSame = !isUp && !isDown;

    if (isSame) return { icon: <ArrowRight className="h-4 w-4" />, color: "text-muted-foreground" };

    if (range && (range.low != null || range.high != null)) {
      // Determine if latest is in/out of range
      const low = range.low;
      const high = range.high;
      const latestInRange = (low == null || latest >= low) && (high == null || latest <= high);
      const prevInRange = (low == null || previous >= low) && (high == null || previous <= high);

      if (latestInRange) {
        // Moving into or staying in range = good
        return {
          icon: isUp ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />,
          color: "text-success",
        };
      }
      // Latest is out of range - is it getting worse or better?
      const latestDistFromRange = low != null && latest < low ? low - latest
        : high != null && latest > high ? latest - high : 0;
      const prevDistFromRange = prevInRange ? 0
        : low != null && previous < low ? low - previous
        : high != null && previous > high ? previous - high : 0;

      if (latestDistFromRange < prevDistFromRange) {
        // Getting closer to range = improving
        return {
          icon: isUp ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />,
          color: "text-success",
        };
      }
      // Getting further from range = worsening
      return {
        icon: isUp ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />,
        color: "text-destructive",
      };
    }

    // No range data - fall back to default (up = red, down = green)
    if (isUp) return { icon: <ArrowUpRight className="h-4 w-4" />, color: "text-destructive" };
    return { icon: <ArrowDownRight className="h-4 w-4" />, color: "text-success" };
  };

  // Available test names from actual results (for filter dropdown)
  const availableTestNames = useMemo(() => grouped.map((g) => g.test_name).sort(), [grouped]);

  // Filtered & sorted groups
  const filteredGrouped = useMemo(() => {
    let results = grouped;
    if (selectedFilters.size > 0 || filterSearch) {
      results = results.filter((g) => {
        if (selectedFilters.size > 0 && !selectedFilters.has(g.test_name)) return false;
        if (filterSearch && !g.test_name.toLowerCase().includes(filterSearch.toLowerCase())) return false;
        return true;
      });
    }
    const getChange = (g: GroupedResult) => {
      if (g.previous == null || g.latest == null) return 0;
      return g.latest - g.previous;
    };
    const sorted = [...results];
    switch (sortBy) {
      case "alpha": sorted.sort((a, b) => a.test_name.localeCompare(b.test_name)); break;
      case "alpha-desc": sorted.sort((a, b) => b.test_name.localeCompare(a.test_name)); break;
      case "improving": sorted.sort((a, b) => getChange(a) - getChange(b)); break;
      case "worsening": sorted.sort((a, b) => getChange(b) - getChange(a)); break;
      case "latest-date": sorted.sort((a, b) => {
        const aDate = a.history[a.history.length - 1]?.date || "";
        const bDate = b.history[b.history.length - 1]?.date || "";
        return bDate.localeCompare(aDate);
      }); break;
      case "oldest-date": sorted.sort((a, b) => {
        const aDate = a.history[a.history.length - 1]?.date || "";
        const bDate = b.history[b.history.length - 1]?.date || "";
        return aDate.localeCompare(bDate);
      }); break;
      case "abnormal": sorted.sort((a, b) => {
        const aRange = ranges[a.test_name];
        const bRange = ranges[b.test_name];
        const aAbn = aRange && a.latest != null && (
          (aRange.low != null && a.latest < aRange.low) || (aRange.high != null && a.latest > aRange.high)
        ) ? 1 : 0;
        const bAbn = bRange && b.latest != null && (
          (bRange.low != null && b.latest < bRange.low) || (bRange.high != null && b.latest > bRange.high)
        ) ? 1 : 0;
        if (aAbn !== bAbn) return bAbn - aAbn;
        return a.test_name.localeCompare(b.test_name);
      }); break;
    }
    return sorted;
  }, [grouped, selectedFilters, filterSearch, sortBy, ranges]);

  const toggleFilter = (name: string) => {
    setSelectedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  if (loading) return <p className="text-muted-foreground">Loading results...</p>;

  const renderResultCard = (g: GroupedResult, currentGroupName?: string) => {
    const trend = getTrend(g.previous, g.latest, g.test_name);
    const range = ranges[g.test_name];
    const chartData = g.history
      .filter((h) => h.value !== null)
      .map((h) => ({
        date: format(new Date(h.date), "MMM d"),
        value: h.value,
      }));

    const rangeLabel = range
      ? `${range.low != null ? range.low : ''}–${range.high != null ? range.high : ''}`
      : null;

    // Determine if latest value is out of range for visual indicator
    const latestOutOfRange = range && g.latest != null && (
      (range.low != null && g.latest < range.low) || (range.high != null && g.latest > range.high)
    );

    return (
      <Collapsible key={g.test_name}>
        <Card className="border-0 rounded-none shadow-none">
          <CollapsibleTrigger asChild>
            <CardContent className="flex cursor-pointer items-center justify-between p-4 group">
              <div className="flex items-center gap-2">
                <span className="font-medium">{g.test_name}</span>
                <span className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
                  <RenameTestButton currentName={g.test_name} allTestNames={allTestNames} onRename={renameTest} />
                  {clinicalGroups && currentGroupName && (
                    <MoveToGroupButton
                      testName={g.test_name}
                      currentGroup={currentGroupName}
                      availableGroups={availableGroupNames}
                      onMoved={handleMoveTest}
                    />
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">{g.previous != null ? `${g.previous}${g.unit ? ` ${g.unit}` : ''}` : '—'}</span>
                <span className={trend.color}>{trend.icon}</span>
                <span className={`font-semibold ${latestOutOfRange ? 'text-destructive' : ''}`}>{g.latest}{g.unit && ` ${g.unit}`}</span>
                {rangeLabel && (
                  <span className="text-xs text-muted-foreground ml-1">({rangeLabel})</span>
                )}
                <ChevronDown className="ml-2 h-4 w-4 text-muted-foreground" />
              </div>
            </CardContent>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="border-t border-border px-4 py-3">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-muted-foreground">
                    <th className="text-left font-medium pb-1">Date</th>
                    <th className="text-right font-medium pb-1">Value</th>
                    <th className="w-8"></th>
                  </tr>
                </thead>
                <tbody>
                  {g.history.map((h) => (
                    <tr key={h.id} className="border-t border-border/50">
                      <td className="py-1">
                        {format(new Date(h.date), "MMM d, yyyy")}
                        {h.date.includes("T") && !h.date.endsWith("T00:00:00") && (
                          <span className="text-muted-foreground ml-1 text-xs">
                            {format(new Date(h.date), "HH:mm")}
                          </span>
                        )}
                      </td>
                      <td className="text-right py-1">{h.value}{g.unit && ` ${g.unit}`}</td>
                      <td className="py-1 text-right">
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => deleteResult(h.id)}>
                          <Trash2 className="h-3 w-3 text-muted-foreground" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <InlineAddResult testName={g.test_name} patientId={patientId} onAdded={fetchResults} />

              {chartData.length >= 2 && (
                <div className="mt-4 border-t border-border/50 pt-3">
                  <ResponsiveContainer width="100%" height={120}>
                    <LineChart data={chartData}>
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                      <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} width={40} domain={["auto", "auto"]} />
                      <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: "1px solid hsl(var(--border))" }} />
                      <Line type="monotone" dataKey="value" stroke="hsl(var(--primary))" strokeWidth={1.5} dot={{ r: 2.5, fill: "hsl(var(--primary))" }} activeDot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    );
  };

  return (
    <div className="space-y-2">
      {/* Filter groups */}
      <FilterGroupManager
        patientId={patientId}
        availableTests={availableTestNames}
        onApplyGroup={(tests) => {
          setSelectedFilters(tests);
        }}
        activeGroupId={activeGroupId}
        onActiveGroupChange={setActiveGroupId}
      />
      {/* Filter bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search investigations..."
            value={filterSearch}
            onChange={(e) => setFilterSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Popover open={filterPopoverOpen} onOpenChange={setFilterPopoverOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 shrink-0">
              <ChevronsUpDown className="mr-1 h-4 w-4" />
              Filter{selectedFilters.size > 0 && ` (${selectedFilters.size})`}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-56 p-0 bg-popover border border-border shadow-md z-50" align="end">
            <Command>
              <CommandInput placeholder="Find test..." />
              <CommandList>
                <CommandEmpty>No tests found.</CommandEmpty>
                <CommandGroup>
                  {availableTestNames.map((name) => (
                    <CommandItem
                      key={name}
                      value={name}
                      onSelect={() => toggleFilter(name)}
                      className="flex items-center gap-2"
                    >
                      <div className={`flex h-4 w-4 items-center justify-center rounded border ${selectedFilters.has(name) ? "bg-primary border-primary" : "border-muted-foreground/30"}`}>
                        {selectedFilters.has(name) && <Check className="h-3 w-3 text-primary-foreground" />}
                      </div>
                      <span>{name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
            {selectedFilters.size > 0 && (
              <div className="border-t border-border p-1">
                <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => setSelectedFilters(new Set())}>
                  Clear filters
                </Button>
              </div>
            )}
          </PopoverContent>
        </Popover>

        <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
          <SelectTrigger className="h-9 w-[140px] shrink-0">
            <ArrowUpDown className="mr-1 h-3.5 w-3.5" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="bg-popover border border-border shadow-md z-50">
            <SelectItem value="alpha">A → Z</SelectItem>
            <SelectItem value="alpha-desc">Z → A</SelectItem>
            <SelectItem value="abnormal">Abnormal first</SelectItem>
            <SelectItem value="latest-date">Most recent first</SelectItem>
            <SelectItem value="oldest-date">Oldest first</SelectItem>
            <SelectItem value="worsening">Worsening ↑</SelectItem>
            <SelectItem value="improving">Improving ↓</SelectItem>
          </SelectContent>
        </Select>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <span className="hidden" />
          </DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Investigation Result</DialogTitle></DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-1">
              <Label>Test Name *</Label>
              <Popover open={testComboOpen} onOpenChange={setTestComboOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                    {testName || "Select or type a test..."}
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search tests..." onValueChange={(v) => setTestName(v)} />
                    <CommandList>
                      <CommandEmpty>
                        <button
                          type="button"
                          className="w-full px-3 py-2 text-sm text-left hover:bg-secondary/50"
                          onClick={() => { setTestComboOpen(false); }}
                        >
                          Use "{testName}"
                        </button>
                      </CommandEmpty>
                      <CommandGroup>
                        {allTestNames.map((name) => (
                          <CommandItem
                            key={name}
                            value={name}
                            onSelect={(v) => { setTestName(v); setTestComboOpen(false); }}
                            className="flex items-center justify-between"
                          >
                            <span>{name}</span>
                            <button
                              type="button"
                              className="ml-2 rounded p-0.5 hover:bg-destructive/10"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeFromDropdown(name);
                              }}
                            >
                              <X className="h-3 w-3 text-muted-foreground hover:text-destructive" />
                            </button>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-1">
              <Label>Value</Label>
              <Input type="number" step="any" value={resultValue} onChange={(e) => setResultValue(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Date</Label>
                <Input type="date" value={collectedAt} onChange={(e) => setCollectedAt(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Time <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input type="time" value={collectedTime} onChange={(e) => setCollectedTime(e.target.value)} />
              </div>
            </div>
            <Button type="submit" className="w-full">Add Result</Button>
          </form>
        </DialogContent>
        </Dialog>
      </div>

      {filteredGrouped.length === 0 ? (
        <p className="text-muted-foreground">{grouped.length === 0 ? "No investigation results yet." : "No matching investigations."}</p>
      ) : clinicalGroups ? (
        // Grouped view
        (() => {
          const PRIORITY_ORDER = ["Inflammatory Markers", "Renal Profile", "CBC"];
          const PRIORITY_ALIASES: Record<string, number> = {
            "Inflammatory Markers": 0, "Inflammatory": 0, "CRP": 0,
            "Renal Profile": 1, "Renal Function": 1, "Renal": 1, "U&E": 1,
            "CBC": 2, "Haematology": 2, "FBC": 2, "Full Blood Count": 2, "Complete Blood Count": 2,
          };
          const groupOrder = Object.keys(clinicalGroups).sort((a, b) => {
            const aPri = PRIORITY_ALIASES[a] ?? 999;
            const bPri = PRIORITY_ALIASES[b] ?? 999;
            if (aPri !== bPri) return aPri - bPri;
            return a.localeCompare(b);
          });
          // Build a set of all tests assigned to a group
          const assignedTests = new Set(Object.values(clinicalGroups).flat());
          // Find any results not in a group
          const ungrouped = filteredGrouped.filter((g) => !assignedTests.has(g.test_name));

          return (
            <div className="space-y-3">
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => {
                    const allGroupNames = [...groupOrder, ...(ungrouped.length > 0 ? ["__ungrouped__"] : [])];
                    setCollapsedGroups(new Set(allGroupNames));
                  }}
                >
                  Collapse All
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => setCollapsedGroups(new Set())}
                >
                  Expand All
                </Button>
              </div>
              {groupOrder.map((groupName) => {
                const testsInGroup = clinicalGroups[groupName];
                const groupResults = filteredGrouped.filter((g) => testsInGroup.includes(g.test_name));
                if (groupResults.length === 0) return null;
                const isCollapsed = collapsedGroups.has(groupName);

                return (
                  <div key={groupName} className="border border-border rounded-lg overflow-hidden">
                    <button
                      type="button"
                      className="w-full flex items-center gap-2 px-4 py-2.5 bg-muted/50 hover:bg-muted transition-colors text-left"
                      onClick={() => toggleGroupCollapse(groupName)}
                    >
                      {isCollapsed ? <ChevronRight className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                      <span className="font-semibold text-sm">{groupName}</span>
                      <span className="text-xs text-muted-foreground">({groupResults.length})</span>
                    </button>
                    {!isCollapsed && (
                      <div className="divide-y divide-border/50">
                        {groupResults.map((g) => renderResultCard(g, groupName))}
                      </div>
                    )}
                  </div>
                );
              })}
              {ungrouped.length > 0 && (
                <div className="border border-border rounded-lg overflow-hidden">
                  <button
                    type="button"
                    className="w-full flex items-center gap-2 px-4 py-2.5 bg-muted/50 hover:bg-muted transition-colors text-left"
                    onClick={() => toggleGroupCollapse("__ungrouped__")}
                  >
                    {collapsedGroups.has("__ungrouped__") ? <ChevronRight className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                    <span className="font-semibold text-sm">Other</span>
                    <span className="text-xs text-muted-foreground">({ungrouped.length})</span>
                  </button>
                  {!collapsedGroups.has("__ungrouped__") && (
                    <div className="divide-y divide-border/50">
                      {ungrouped.map((g) => renderResultCard(g, "Other"))}
                    </div>
                  )}
                </div>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={() => saveClinicalGroups(null)}
              >
                Clear grouping
              </Button>
            </div>
          );
        })()
      ) : (
        filteredGrouped.map((g) => renderResultCard(g))
      )}
    </div>
  );
}

function InlineAddResult({ testName, patientId, onAdded }: { testName: string; patientId: string; onAdded: () => void }) {
  const [value, setValue] = useState("");
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [time, setTime] = useState("");
  const [adding, setAdding] = useState(false);

  const handleSubmit = async () => {
    if (!value) return;
    setAdding(true);
    const { error } = await supabase.from("blood_results").insert({
      patient_id: patientId,
      test_name: testName,
      result_value: parseFloat(value),
      unit: null,
      collected_at: time
        ? `${date || format(new Date(), "yyyy-MM-dd")}T${time}:00`
        : date || format(new Date(), "yyyy-MM-dd"),
    });
    if (error) {
      toast.error(error.message);
    } else {
      setValue("");
      setDate(format(new Date(), "yyyy-MM-dd"));
      setTime("");
      onAdded();
    }
    setAdding(false);
  };

  return (
    <div className="mt-2 flex items-end gap-2 border-t border-border/50 pt-2">
      <div className="flex-1">
        <Input
          type="number"
          step="any"
          placeholder="Value"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="h-8 text-sm"
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
        />
      </div>
      <div>
        <Input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="h-8 text-sm w-32"
        />
      </div>
      <div>
        <Input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className="h-8 text-sm w-24"
          placeholder="Time"
        />
      </div>
      <Button size="sm" variant="outline" className="h-8" onClick={handleSubmit} disabled={!value || adding}>
        <Plus className="h-3 w-3" />
      </Button>
    </div>
  );
}

function RenameTestButton({ currentName, allTestNames, onRename }: { currentName: string; allTestNames: string[]; onRename: (oldName: string, newName: string) => Promise<void> }) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [search, setSearch] = useState("");

  return (
    <Popover open={renameOpen} onOpenChange={setRenameOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={(e) => { e.stopPropagation(); setRenameOpen(true); }}
        >
          <Pencil className="h-3 w-3 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-0" align="start" onClick={(e) => e.stopPropagation()}>
        <Command>
          <CommandInput placeholder="Rename to..." value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>
              {search && (
                <button
                  type="button"
                  className="w-full px-3 py-2 text-sm text-left hover:bg-secondary/50"
                  onClick={() => { onRename(currentName, search); setRenameOpen(false); setSearch(""); }}
                >
                  Use "{search}"
                </button>
              )}
            </CommandEmpty>
            <CommandGroup>
              {allTestNames.filter((n) => n !== currentName).map((name) => (
                <CommandItem
                  key={name}
                  value={name}
                  onSelect={(v) => { onRename(currentName, v); setRenameOpen(false); setSearch(""); }}
                >
                  {name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
