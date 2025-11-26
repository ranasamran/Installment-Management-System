import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { X, Filter, RotateCcw } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterConfig {
  type: "text" | "select" | "multiselect" | "number" | "daterange";
  key: string;
  label: string;
  placeholder?: string;
  options?: FilterOption[];
  min?: number;
  max?: number;
}

interface AdvancedFilterPanelProps {
  filters: FilterConfig[];
  values: Record<string, any>;
  onChange: (values: Record<string, any>) => void;
  onReset: () => void;
  defaultOpen?: boolean;
}

export function AdvancedFilterPanel({
  filters,
  values,
  onChange,
  onReset,
  defaultOpen = false,
}: AdvancedFilterPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const activeFilterCount = Object.values(values).filter(
    (v) => v !== undefined && v !== null && v !== "" && (Array.isArray(v) ? v.length > 0 : true)
  ).length;

  const handleFilterChange = (key: string, value: any) => {
    onChange({ ...values, [key]: value });
  };

  const handleRemoveFilter = (key: string) => {
    const newValues = { ...values };
    delete newValues[key];
    onChange(newValues);
  };

  const renderFilter = (filter: FilterConfig) => {
    switch (filter.type) {
      case "text":
        return (
          <div key={filter.key} className="space-y-2">
            <Label htmlFor={filter.key}>{filter.label}</Label>
            <Input
              id={filter.key}
              placeholder={filter.placeholder || `Filter by ${filter.label.toLowerCase()}`}
              value={values[filter.key] || ""}
              onChange={(e) => handleFilterChange(filter.key, e.target.value)}
            />
          </div>
        );

      case "select":
        return (
          <div key={filter.key} className="space-y-2">
            <Label htmlFor={filter.key}>{filter.label}</Label>
            <Select
              value={values[filter.key] || ""}
              onValueChange={(value) => handleFilterChange(filter.key, value || undefined)}
            >
              <SelectTrigger id={filter.key}>
                <SelectValue placeholder={filter.placeholder || `Select ${filter.label.toLowerCase()}`} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All</SelectItem>
                {filter.options?.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );

      case "multiselect":
        const selectedValues = (values[filter.key] as string[]) || [];
        return (
          <div key={filter.key} className="space-y-2">
            <Label>{filter.label}</Label>
            <Select
              value=""
              onValueChange={(value) => {
                if (value && !selectedValues.includes(value)) {
                  handleFilterChange(filter.key, [...selectedValues, value]);
                }
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={filter.placeholder || `Select ${filter.label.toLowerCase()}`} />
              </SelectTrigger>
              <SelectContent>
                {filter.options?.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedValues.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {selectedValues.map((value) => {
                  const option = filter.options?.find((opt) => opt.value === value);
                  return (
                    <Badge key={value} variant="secondary" className="flex items-center gap-1">
                      {option?.label || value}
                      <button
                        onClick={() => {
                          handleFilterChange(
                            filter.key,
                            selectedValues.filter((v) => v !== value)
                          );
                        }}
                        className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>
        );

      case "number":
        return (
          <div key={filter.key} className="space-y-2">
            <Label>{filter.label}</Label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor={`${filter.key}_min`} className="text-xs text-muted-foreground">
                  Min
                </Label>
                <Input
                  id={`${filter.key}_min`}
                  type="number"
                  placeholder="Min"
                  value={values[`${filter.key}_min`] || ""}
                  onChange={(e) =>
                    handleFilterChange(`${filter.key}_min`, e.target.value ? Number(e.target.value) : undefined)
                  }
                  min={filter.min}
                  max={filter.max}
                />
              </div>
              <div>
                <Label htmlFor={`${filter.key}_max`} className="text-xs text-muted-foreground">
                  Max
                </Label>
                <Input
                  id={`${filter.key}_max`}
                  type="number"
                  placeholder="Max"
                  value={values[`${filter.key}_max`] || ""}
                  onChange={(e) =>
                    handleFilterChange(`${filter.key}_max`, e.target.value ? Number(e.target.value) : undefined)
                  }
                  min={filter.min}
                  max={filter.max}
                />
              </div>
            </div>
          </div>
        );

      case "daterange":
        return (
          <div key={filter.key} className="space-y-2">
            <Label>{filter.label}</Label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor={`${filter.key}_from`} className="text-xs text-muted-foreground">
                  From
                </Label>
                <Input
                  id={`${filter.key}_from`}
                  type="date"
                  value={values[`${filter.key}_from`] || ""}
                  onChange={(e) => handleFilterChange(`${filter.key}_from`, e.target.value || undefined)}
                />
              </div>
              <div>
                <Label htmlFor={`${filter.key}_to`} className="text-xs text-muted-foreground">
                  To
                </Label>
                <Input
                  id={`${filter.key}_to`}
                  type="date"
                  value={values[`${filter.key}_to`] || ""}
                  onChange={(e) => handleFilterChange(`${filter.key}_to`, e.target.value || undefined)}
                />
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="w-full">
      <div className="flex items-center justify-between mb-2">
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <Filter className="h-4 w-4" />
            Filters
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-1">
                {activeFilterCount}
              </Badge>
            )}
          </Button>
        </CollapsibleTrigger>
        {activeFilterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onReset} className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Reset
          </Button>
        )}
      </div>

      <CollapsibleContent>
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm">Filter Options</CardTitle>
              {activeFilterCount > 0 && (
                <Button variant="ghost" size="sm" onClick={onReset}>
                  Clear All
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filters.map(renderFilter)}
            </div>
            {activeFilterCount > 0 && (
              <div className="mt-4 pt-4 border-t">
                <div className="flex flex-wrap gap-2">
                  {Object.entries(values).map(([key, value]) => {
                    if (!value || (Array.isArray(value) && value.length === 0)) return null;
                    const filter = filters.find((f) => f.key === key);
                    if (!filter) return null;

                    let displayValue: string;
                    if (Array.isArray(value)) {
                      displayValue = value.join(", ");
                    } else if (typeof value === "object") {
                      return null;
                    } else {
                      displayValue = String(value);
                    }

                    return (
                      <Badge key={key} variant="secondary" className="flex items-center gap-1">
                        {filter.label}: {displayValue}
                        <button
                          onClick={() => handleRemoveFilter(key)}
                          className="ml-1 hover:bg-secondary-foreground/20 rounded-full p-0.5"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </CollapsibleContent>
    </Collapsible>
  );
}

