import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Search, ChevronsUpDown, Check, ArrowUpDown } from "lucide-react";
import FilterGroupManager from "@/components/patient/FilterGroupManager";

export interface SortOption {
  value: string;
  label: string;
}

interface InvestigationToolbarProps {
  search: string;
  onSearchChange: (v: string) => void;
  filterItems: string[];
  selectedFilters: Set<string>;
  onToggleFilter: (name: string) => void;
  onClearFilters: () => void;
  sortBy: string;
  onSortChange: (v: string) => void;
  sortOptions: SortOption[];
  patientId: string;
  groupStoragePrefix: string;
  activeGroupId: string | null;
  onActiveGroupChange: (id: string | null) => void;
  onApplyGroup: (tests: Set<string>) => void;
  searchPlaceholder?: string;
}

export default function InvestigationToolbar({
  search,
  onSearchChange,
  filterItems,
  selectedFilters,
  onToggleFilter,
  onClearFilters,
  sortBy,
  onSortChange,
  sortOptions,
  patientId,
  groupStoragePrefix,
  activeGroupId,
  onActiveGroupChange,
  onApplyGroup,
  searchPlaceholder = "Search...",
}: InvestigationToolbarProps) {
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);

  return (
    <div className="space-y-2">
      <FilterGroupManager
        patientId={`${groupStoragePrefix}-${patientId}`}
        availableTests={filterItems}
        onApplyGroup={onApplyGroup}
        activeGroupId={activeGroupId}
        onActiveGroupChange={onActiveGroupChange}
      />
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <div className="flex items-center gap-2">
          {filterItems.length > 0 && (
            <Popover open={filterPopoverOpen} onOpenChange={setFilterPopoverOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 shrink-0">
                  <ChevronsUpDown className="mr-1 h-4 w-4" />
                  <span className="hidden sm:inline">Filter</span>{selectedFilters.size > 0 && ` (${selectedFilters.size})`}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-0 bg-popover border border-border shadow-md z-50" align="end">
                <Command>
                  <CommandInput placeholder="Find..." />
                  <CommandList>
                    <CommandEmpty>No items found.</CommandEmpty>
                    <CommandGroup>
                      {filterItems.map((name) => (
                        <CommandItem
                          key={name}
                          value={name}
                          onSelect={() => onToggleFilter(name)}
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
                    <Button variant="ghost" size="sm" className="w-full text-xs" onClick={onClearFilters}>
                      Clear filters
                    </Button>
                  </div>
                )}
              </PopoverContent>
            </Popover>
          )}
          <Select value={sortBy} onValueChange={onSortChange}>
            <SelectTrigger className="h-9 w-[120px] sm:w-[140px] shrink-0">
              <ArrowUpDown className="mr-1 h-3.5 w-3.5" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-popover border border-border shadow-md z-50">
              {sortOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}
