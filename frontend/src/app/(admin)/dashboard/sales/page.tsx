"use client";

import { useState } from "react";
import {
  CalendarDays,
  Percent,
  Plus,
  Shuffle,
  Tag,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

import { useProducts } from "@/hooks/use-products";
import {
  useAddRandomSaleItems,
  useAddSaleItem,
  useAdminSale,
  useAdminSales,
  useCreateSale,
  useDeleteSale,
  useRemoveSaleItem,
  useUpdateSale,
} from "@/hooks/use-sales";
import { formatMoney } from "@/lib/formatters";
import type { Sale, SaleWithItems } from "@/lib/api-types";
import { resolveImageUrl } from "@/lib/utils";

// ══════════════════════════════════════════════════════════════
// Presets & helpers
// ══════════════════════════════════════════════════════════════
interface Preset {
  key: string;
  label: string;
  name: string;
  description: string;
  discount: number;
  start: [month: number, day: number];
  end: [month: number, day: number];
}

const PRESETS: Preset[] = [
  {
    key: "january",
    label: "January Sale",
    name: "January Sale",
    description: "Kick off the new year with fresh deals.",
    discount: 25,
    start: [0, 1],
    end: [0, 31],
  },
  {
    key: "summer",
    label: "Summer Sale",
    name: "Summer Sale",
    description: "Hot-weather essentials at cool prices.",
    discount: 30,
    start: [5, 1],
    end: [7, 31],
  },
  {
    key: "christmas",
    label: "Christmas Sale",
    name: "Christmas Sale",
    description: "Gifts and festive favourites.",
    discount: 20,
    start: [11, 1],
    end: [11, 26],
  },
  {
    key: "boxing",
    label: "Boxing Day Sale",
    name: "Boxing Day Sale",
    description: "Post-Christmas blowout.",
    discount: 45,
    start: [11, 26],
    end: [11, 31],
  },
  {
    key: "blackfriday",
    label: "Black Friday",
    name: "Black Friday",
    description: "The biggest discounts of the year.",
    discount: 35,
    start: [10, 24],
    end: [10, 30],
  },
];

const selectClass =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

interface SaleForm {
  name: string;
  description: string;
  discount: string;
  starts: string;
  ends: string;
  active: boolean;
}

const EMPTY_FORM: SaleForm = {
  name: "",
  description: "",
  discount: "10",
  starts: "",
  ends: "",
  active: true,
};

function toLocalInput(year: number, month: number, day: number): string {
  const d = new Date(year, month, day, 9, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function isoOrNull(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

function fmtRange(sale: Sale): string {
  if (!sale.starts_at && !sale.ends_at) return "No date limit";
  const from = sale.starts_at
    ? new Date(sale.starts_at).toLocaleDateString()
    : "…";
  const to = sale.ends_at ? new Date(sale.ends_at).toLocaleDateString() : "…";
  return `${from} → ${to}`;
}

// ══════════════════════════════════════════════════════════════
// Page
// ══════════════════════════════════════════════════════════════
export default function AdminSalesPage() {
  const { data: sales, isLoading } = useAdminSales();
  const [createOpen, setCreateOpen] = useState(false);
  const [manageId, setManageId] = useState<number | null>(null);

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Sales &amp; discounts</h1>
          <p className="text-sm text-muted-foreground">
            Create campaigns, price individual products and pick random deals.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          New sale
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full rounded-xl" />
          ))}
        </div>
      ) : !sales || sales.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <Tag className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
          <p className="font-medium">No sales yet</p>
          <p className="text-sm text-muted-foreground">
            Create your first campaign with the “New sale” button.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sales.map((sale) => (
            <SaleCard
              key={sale.id}
              sale={sale}
              onManage={() => setManageId(sale.id)}
            />
          ))}
        </div>
      )}

      <CreateSaleDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ManageSaleDialog saleId={manageId} onClose={() => setManageId(null)} />
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// Sale card
// ══════════════════════════════════════════════════════════════
function SaleCard({ sale, onManage }: { sale: Sale; onManage: () => void }) {
  const remove = useDeleteSale();

  return (
    <Card className="group relative overflow-hidden transition-colors hover:border-foreground/15">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">{sale.name}</CardTitle>
            <CardDescription className="line-clamp-2">
              {sale.description || "No description"}
            </CardDescription>
          </div>
          <Badge variant={sale.is_active ? "default" : "secondary"}>
            {sale.is_active ? "Active" : "Paused"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
            <Percent className="h-3 w-3" />
            {sale.discount_percent}% default
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
            <Tag className="h-3 w-3" />
            {sale.item_count} products
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1">
            <CalendarDays className="h-3 w-3" />
            {fmtRange(sale)}
          </span>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={onManage}>
            Manage products
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            disabled={remove.isPending}
            onClick={() => {
              if (window.confirm(`Delete "${sale.name}" and all its items?`)) {
                remove.mutate(sale.id);
              }
            }}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ══════════════════════════════════════════════════════════════
// Create dialog
// ══════════════════════════════════════════════════════════════
function CreateSaleDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const create = useCreateSale();
  const [form, setForm] = useState<SaleForm>(EMPTY_FORM);
  const [presetKey, setPresetKey] = useState("");

  const applyPreset = (key: string) => {
    setPresetKey(key);
    const preset = PRESETS.find((p) => p.key === key);
    if (!preset) return;
    const year = new Date().getFullYear();
    setForm({
      name: preset.name,
      description: preset.description,
      discount: String(preset.discount),
      starts: toLocalInput(year, preset.start[0], preset.start[1]),
      ends: toLocalInput(year, preset.end[0], preset.end[1]),
      active: true,
    });
  };

  const submit = () => {
    if (!form.name.trim()) return;
    create.mutate(
      {
        name: form.name.trim(),
        description: form.description.trim() || null,
        discount_percent: Number(form.discount) || 10,
        starts_at: isoOrNull(form.starts),
        ends_at: isoOrNull(form.ends),
        is_active: form.active,
      },
      {
        onSuccess: () => {
          setForm(EMPTY_FORM);
          setPresetKey("");
          onOpenChange(false);
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New sale</DialogTitle>
          <DialogDescription>
            Start from a seasonal preset or build your own campaign.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="sale-preset">Preset</Label>
            <select
              id="sale-preset"
              className={selectClass}
              value={presetKey}
              onChange={(e) => applyPreset(e.target.value)}
            >
              <option value="">Custom</option>
              {PRESETS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="sale-name">Name</Label>
            <Input
              id="sale-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Summer Sale"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="sale-desc">Description</Label>
            <Textarea
              id="sale-desc"
              rows={2}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="sale-discount">Default discount (%)</Label>
              <Input
                id="sale-discount"
                type="number"
                min={1}
                max={90}
                value={form.discount}
                onChange={(e) =>
                  setForm({ ...form, discount: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Visibility</Label>
              <label className="flex h-9 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) =>
                    setForm({ ...form, active: e.target.checked })
                  }
                />
                Active in storefront
              </label>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sale-start">Starts</Label>
              <Input
                id="sale-start"
                type="datetime-local"
                value={form.starts}
                onChange={(e) =>
                  setForm({ ...form, starts: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sale-end">Ends</Label>
              <Input
                id="sale-end"
                type="datetime-local"
                value={form.ends}
                onChange={(e) => setForm({ ...form, ends: e.target.value })}
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={create.isPending || !form.name.trim()}
          >
            {create.isPending ? "Creating…" : "Create sale"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ══════════════════════════════════════════════════════════════
// Manage dialog
// ══════════════════════════════════════════════════════════════
function ManageSaleDialog({
  saleId,
  onClose,
}: {
  saleId: number | null;
  onClose: () => void;
}) {
  const { data: sale, isLoading } = useAdminSale(saleId);

  return (
    <Dialog open={saleId !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{sale ? sale.name : "Sale"}</DialogTitle>
          <DialogDescription>
            Manage discounted products and bulk picks.
          </DialogDescription>
        </DialogHeader>

        {isLoading || !sale ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <SaleEditor key={sale.id} sale={sale} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SaleEditor({ sale }: { sale: SaleWithItems }) {
  const removeItem = useRemoveSaleItem(sale.id);
  const addItem = useAddSaleItem(sale.id);
  const addRandom = useAddRandomSaleItems(sale.id);
  const update = useUpdateSale(sale.id);

  const [search, setSearch] = useState("");
  const { data: productPage } = useProducts({
    q: search || undefined,
    size: 6,
  });

  const [itemDiscount, setItemDiscount] = useState(String(sale.discount_percent));
  const [itemPrice, setItemPrice] = useState("");
  const [randomCount, setRandomCount] = useState("10");
  const [randomPercent, setRandomPercent] = useState(
    String(sale.discount_percent),
  );
  const [saleDiscount, setSaleDiscount] = useState(
    String(sale.discount_percent),
  );
  const [saleActive, setSaleActive] = useState(sale.is_active);

  const results =
    search.trim().length >= 2
      ? (productPage?.items ?? []).filter(
          (p) => !sale.items.some((i) => i.product_id === p.id),
        )
      : [];

  const addProduct = (productId: number) => {
    if (itemPrice.trim()) {
      addItem.mutate({ product_id: productId, sale_price: itemPrice.trim() });
    } else {
      addItem.mutate({
        product_id: productId,
        discount_percent: Number(itemDiscount) || sale.discount_percent,
      });
    }
  };

  return (
    <div className="max-h-[70vh] space-y-6 overflow-y-auto pr-1">
      {/* Campaign settings */}
      <div className="rounded-lg border bg-muted/30 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="edit-discount">Default discount (%)</Label>
            <Input
              id="edit-discount"
              type="number"
              min={1}
              max={90}
              className="w-28"
              value={saleDiscount}
              onChange={(e) => setSaleDiscount(e.target.value)}
            />
          </div>
          <label className="flex h-9 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={saleActive}
              onChange={(e) => setSaleActive(e.target.checked)}
            />
            Active
          </label>
          <Button
            size="sm"
            variant="outline"
            disabled={update.isPending}
            onClick={() =>
              update.mutate({
                discount_percent: Number(saleDiscount) || sale.discount_percent,
                is_active: saleActive,
              })
            }
          >
            Save
          </Button>
          <span className="ml-auto text-xs text-muted-foreground">
            {sale.item_count} products · {fmtRange(sale)}
          </span>
        </div>
      </div>

      {/* Current items */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Products in this sale</h3>
        {sale.items.length === 0 ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            Nothing added yet.
          </p>
        ) : (
          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {sale.items.map((item) => {
              const image = resolveImageUrl(item.image_url);
              return (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-lg border p-2"
                >
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={image}
                      alt={item.product_name}
                      className="h-10 w-10 rounded-md object-cover"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-md bg-muted" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {item.product_name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      <span className="line-through">
                        {formatMoney(item.product_price)}
                      </span>{" "}
                      →{" "}
                      <span className="font-semibold text-foreground">
                        {formatMoney(item.sale_price)}
                      </span>{" "}
                      (-{item.discount_percent}%)
                    </p>
                  </div>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={removeItem.isPending}
                    onClick={() => removeItem.mutate(item.id)}
                    aria-label={`Remove ${item.product_name}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Separator />

      {/* Add a product */}
      <section className="space-y-3">
        <h3 className="text-sm font-semibold">Add a product</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="item-discount">Discount (%)</Label>
            <Input
              id="item-discount"
              type="number"
              min={1}
              max={90}
              value={itemDiscount}
              onChange={(e) => setItemDiscount(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="item-price">…or sale price ($)</Label>
            <Input
              id="item-price"
              type="number"
              min={0.01}
              step={0.01}
              value={itemPrice}
              placeholder="Overrides %"
              onChange={(e) => setItemPrice(e.target.value)}
            />
          </div>
        </div>
        <Input
          placeholder="Search products by name or SKU (min 2 chars)…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {results.length > 0 && (
          <div className="divide-y rounded-lg border">
            {results.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 p-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.sku} · {formatMoney(p.price)}
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={addItem.isPending}
                  onClick={() => addProduct(p.id)}
                >
                  Add
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      <Separator />

      {/* Random picks */}
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Shuffle className="h-4 w-4" />
          Random picks
        </h3>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="random-count">How many</Label>
            <Input
              id="random-count"
              type="number"
              min={1}
              max={50}
              className="w-24"
              value={randomCount}
              onChange={(e) => setRandomCount(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="random-percent">Discount (%)</Label>
            <Input
              id="random-percent"
              type="number"
              min={1}
              max={90}
              className="w-24"
              value={randomPercent}
              onChange={(e) => setRandomPercent(e.target.value)}
            />
          </div>
          <Button
            variant="outline"
            disabled={addRandom.isPending}
            onClick={() =>
              addRandom.mutate({
                count: Number(randomCount) || 10,
                discount_percent: Number(randomPercent) || null,
              })
            }
          >
            {addRandom.isPending ? "Picking…" : "Add random products"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Picks random active products that aren&apos;t in this sale yet.
        </p>
      </section>
    </div>
  );
}
