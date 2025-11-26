import { useEffect, useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Plus, Eye, CheckCircle, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { apiClient } from "@/lib/apiClient";
import { PaymentModal } from "@/components/payments/PaymentModal";
import { ReceiptModal } from "@/components/payments/ReceiptModal";
import { ProductSearchInput } from "@/components/ProductSearchInput";
import { AdvancedFilterPanel, FilterConfig } from "@/components/AdvancedFilterPanel";

interface PurchaseOrder {
  id: string;
  order_number: string;
  order_date: string;
  expected_delivery: string | null;
  status: string;
  total_amount: number | null;
  supplier: { id: string; name: string } | null;
  notes: string | null;
  items?: PurchaseItem[];
  balance_due: number;
  payment_status: string;
}

interface Product {
  id: string;
  title: string;
  sku: string | null;
}

interface Supplier {
  id: string;
  name: string;
}

interface PurchaseItem {
  product_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  product?: Product;
}

const Purchasing = () => {
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [receiveDialogOpen, setReceiveDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [poItems, setPoItems] = useState<PurchaseItem[]>([]);
  const [filterValues, setFilterValues] = useState<Record<string, any>>({});
  const { toast } = useToast();

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [paymentPO, setPaymentPO] = useState<PurchaseOrder | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    supplier_id: "",
    order_date: new Date().toISOString().split("T")[0],
    expected_delivery: "",
    notes: "",
  });

  const [items, setItems] = useState<PurchaseItem[]>([
    { product_id: "", quantity: 1, unit_price: 0, total_price: 0 },
  ]);

  const [receiveData, setReceiveData] = useState({
    batch_number: "",
    expiry_date: "",
  });

  useEffect(() => {
    fetchPurchaseOrders();
    fetchProducts();
    fetchSuppliers();
  }, []);

  const fetchPurchaseOrders = async () => {
    try {
      const data = await apiClient.get<PurchaseOrder[]>("/purchase-orders");
      setPurchaseOrders(data);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    const response = await apiClient.get<any>("/products?per_page=100");
    // Handle paginated response
    if (Array.isArray(response)) {
      setProducts(response);
    } else if (response.data && Array.isArray(response.data)) {
      setProducts(response.data);
    } else {
      setProducts([]);
    }
  };

  const fetchSuppliers = async () => {
    const data = await apiClient.get<Supplier[]>("/suppliers");
    setSuppliers(data);
  };

  const addItem = () => {
    setItems([...items, { product_id: "", quantity: 1, unit_price: 0, total_price: 0 }]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: keyof PurchaseItem, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };

    if (field === "quantity" || field === "unit_price") {
      newItems[index].total_price = newItems[index].quantity * newItems[index].unit_price;
    }

    setItems(newItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (items.length === 0 || items.some((item) => !item.product_id)) {
      toast({
        title: "Error",
        description: "Please add at least one product",
        variant: "destructive",
      });
      return;
    }

    try {
      const totalAmount = items.reduce((sum, item) => sum + item.total_price, 0);
      const poNumber = `PO-${Date.now()}`;

      await apiClient.post("/purchase-orders", {
        supplier_id: formData.supplier_id,
        order_date: formData.order_date,
        expected_delivery: formData.expected_delivery || null,
        notes: formData.notes || null,
        items: items.map(({ product_id, quantity, unit_price }) => ({
          product_id,
          quantity,
          unit_price,
        })),
      });

      toast({
        title: "Success",
        description: "Purchase order created successfully",
      });

      setDialogOpen(false);
      resetForm();
      fetchPurchaseOrders();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleReceivePO = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedPO) return;

    try {
      await apiClient.post(`/purchase-orders/${selectedPO.id}/receive`, {
        batch_number: receiveData.batch_number,
        expiry_date: receiveData.expiry_date || null,
      });

      toast({
        title: "Success",
        description: "Purchase order received and inventory updated",
      });

      setReceiveDialogOpen(false);
      setSelectedPO(null);
      setReceiveData({ batch_number: "", expiry_date: "" });
      fetchPurchaseOrders();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const viewPOItems = async (po: PurchaseOrder) => {
    try {
      const data = await apiClient.get<PurchaseOrder>(`/purchase-orders/${po.id}`);

      setPoItems(data.items || []);
      setSelectedPO(data);
      setViewDialogOpen(true);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      supplier_id: "",
      order_date: new Date().toISOString().split("T")[0],
      expected_delivery: "",
      notes: "",
    });
    setItems([{ product_id: "", quantity: 1, unit_price: 0, total_price: 0 }]);
  };

  const getStatusBadge = (status: string) => {
    const s = (status || "").toLowerCase();
    switch (s) {
      case "pending":
        return <Badge variant="outline">Pending</Badge>;
      case "received":
        return <Badge className="bg-success">Received</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  // Filter configuration
  const filterConfig: FilterConfig[] = [
    {
      type: "text",
      key: "search",
      label: "Search",
      placeholder: "Search by PO number or supplier...",
    },
    {
      type: "select",
      key: "supplier_id",
      label: "Supplier",
      options: suppliers.map((s) => ({ label: s.name, value: s.id })),
    },
    {
      type: "select",
      key: "status",
      label: "Status",
      options: [
        { label: "Pending", value: "pending" },
        { label: "Received", value: "received" },
      ],
    },
    {
      type: "daterange",
      key: "order_date",
      label: "Order Date",
    },
  ];

  // Filter purchase orders based on filter values
  const filteredPurchaseOrders = useMemo(() => {
    let filtered = [...purchaseOrders];

    // Text search
    if (filterValues.search) {
      const search = filterValues.search.toLowerCase();
      filtered = filtered.filter(
        (po) =>
          po.order_number.toLowerCase().includes(search) ||
          po.supplier?.name.toLowerCase().includes(search)
      );
    }

    // Supplier filter
    if (filterValues.supplier_id) {
      filtered = filtered.filter((po) => po.supplier?.id === filterValues.supplier_id);
    }

    // Status filter
    if (filterValues.status) {
      filtered = filtered.filter((po) => (po.status || "").toLowerCase() === filterValues.status);
    }

    // Date range filter
    if (filterValues.order_date_from) {
      filtered = filtered.filter(
        (po) => new Date(po.order_date) >= new Date(filterValues.order_date_from)
      );
    }
    if (filterValues.order_date_to) {
      filtered = filtered.filter(
        (po) => new Date(po.order_date) <= new Date(filterValues.order_date_to)
      );
    }

    return filtered;
  }, [purchaseOrders, filterValues, suppliers]);

  const handleFilterReset = () => {
    setFilterValues({});
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Purchasing</h1>
          <p className="text-muted-foreground">Manage purchase orders and inventory receiving</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={resetForm}>
              <Plus className="mr-2 h-4 w-4" />
              Create Purchase Order
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Purchase Order</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="supplier">Supplier *</Label>
                  <Select
                    value={formData.supplier_id}
                    onValueChange={(value) => setFormData({ ...formData, supplier_id: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select supplier" />
                    </SelectTrigger>
                    <SelectContent>
                      {suppliers.map((supplier) => (
                        <SelectItem key={supplier.id} value={supplier.id}>
                          {supplier.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="order_date">Order Date *</Label>
                  <Input
                    id="order_date"
                    type="date"
                    value={formData.order_date}
                    onChange={(e) => setFormData({ ...formData, order_date: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="expected_delivery">Expected Delivery</Label>
                <Input
                  id="expected_delivery"
                  type="date"
                  value={formData.expected_delivery}
                  onChange={(e) =>
                    setFormData({ ...formData, expected_delivery: e.target.value })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Items</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addItem}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Item
                  </Button>
                </div>

                {items.map((item, index) => (
                  <Card key={index}>
                    <CardContent className="pt-6">
                      <div className="grid gap-4 md:grid-cols-4">
                        <div className="md:col-span-2 space-y-2">
                          <Label>Product *</Label>
                          {item.product_id ? (
                            <div className="flex items-center justify-between p-2 border rounded-md">
                              <div>
                                <p className="font-medium">
                                  {products.find((p) => p.id === item.product_id)?.title || item.product_id}
                                </p>
                                {products.find((p) => p.id === item.product_id)?.sku && (
                                  <p className="text-sm text-muted-foreground">
                                    SKU: {products.find((p) => p.id === item.product_id)?.sku}
                                  </p>
                                )}
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => updateItem(index, "product_id", "")}
                              >
                                Change
                              </Button>
                            </div>
                          ) : (
                            <ProductSearchInput
                              onSelect={(product) => {
                                updateItem(index, "product_id", product.id);
                                // Don't set products array, just store the ID
                              }}
                              placeholder="Search by name, SKU, ISBN, or author..."
                            />
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label>Quantity *</Label>
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(index, "quantity", parseInt(e.target.value) || 0)
                            }
                            required
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Unit Price (PKR) *</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.01"
                            value={item.unit_price}
                            onChange={(e) =>
                              updateItem(index, "unit_price", parseFloat(e.target.value) || 0)
                            }
                            required
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-between mt-4">
                        <div className="text-sm text-muted-foreground">
                          Total: PKR {item.total_price}
                        </div>
                        {items.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeItem(index)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}

                <div className="text-right">
                  <div className="text-lg font-semibold">
                    Total Amount: PKR{" "}
                    {items.reduce((sum, item) => sum + item.total_price, 0).toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Create Purchase Order</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Advanced Filters */}
      <AdvancedFilterPanel
        filters={filterConfig}
        values={filterValues}
        onChange={setFilterValues}
        onReset={handleFilterReset}
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Purchase Orders</CardTitle>
            {filteredPurchaseOrders.length !== purchaseOrders.length && (
              <span className="text-sm text-muted-foreground">
                Showing {filteredPurchaseOrders.length} of {purchaseOrders.length} orders
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filteredPurchaseOrders.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              {purchaseOrders.length === 0
                ? "No purchase orders found. Create your first purchase order to get started."
                : "No orders match your filters. Try adjusting your search criteria."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PO Number</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Order Date</TableHead>
                  <TableHead>Expected Delivery</TableHead>
                  <TableHead>Total Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPurchaseOrders.map((po) => (
                  <TableRow key={po.id}>
                    <TableCell className="font-medium">{po.order_number}</TableCell>
                    <TableCell>{po.supplier?.name || "-"}</TableCell>
                    <TableCell>{format(new Date(po.order_date), "MMM dd, yyyy")}</TableCell>
                    <TableCell>
                      {po.expected_delivery
                        ? format(new Date(po.expected_delivery), "MMM dd, yyyy")
                        : "-"}
                    </TableCell>
                    <TableCell>PKR {po.total_amount || "0.00"}</TableCell>
                    <TableCell>{getStatusBadge(po.status)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => viewPOItems(po)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        {po.status && po.status.toLowerCase() === "pending" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setSelectedPO(po);
                              setReceiveDialogOpen(true);
                            }}
                            title="Receive Items"
                          >
                            <CheckCircle className="h-4 w-4 text-success" />
                          </Button>
                        )}
                        {po.payment_status !== "paid" && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setPaymentPO(po);
                              setPaymentModalOpen(true);
                            }}
                          >
                            Pay
                          </Button>
                        )}
                        {(po.payment_status === "paid" || po.payment_status === "partial") && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              try {
                                const params = new URLSearchParams({
                                  allocatable_id: po.id,
                                  allocatable_type: "App\\Models\\PurchaseOrder",
                                });
                                const response = await apiClient.get<{ data: any[] }>(`/payments?${params.toString()}`);

                                const payments = response.data || [];
                                if (payments.length > 0) {
                                  setSelectedPaymentId(payments[0].id);
                                  setReceiptModalOpen(true);
                                } else {
                                  toast({
                                    title: "No receipt found",
                                    description: "No payment record found for this order.",
                                    variant: "destructive",
                                  });
                                }
                              } catch (error) {
                                toast({
                                  title: "Error",
                                  description: "Failed to load receipt details.",
                                  variant: "destructive",
                                });
                              }
                            }}
                          >
                            Receipt
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Purchase Order Details - {selectedPO?.order_number}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label className="text-muted-foreground">Supplier</Label>
                <p className="font-medium">{selectedPO?.supplier?.name}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Order Date</Label>
                <p className="font-medium">
                  {selectedPO && format(new Date(selectedPO.order_date), "MMM dd, yyyy")}
                </p>
              </div>
            </div>
            {selectedPO?.notes && (
              <div>
                <Label className="text-muted-foreground">Notes</Label>
                <p className="font-medium">{selectedPO.notes}</p>
              </div>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {poItems.map((item, index) => (
                  <TableRow key={index}>
                    <TableCell>{item.product?.title}</TableCell>
                    <TableCell>{item.quantity}</TableCell>
                    <TableCell>PKR {item.unit_price}</TableCell>
                    <TableCell>PKR {item.total_price}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={receiveDialogOpen} onOpenChange={setReceiveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Receive Purchase Order - {selectedPO?.order_number}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleReceivePO} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="batch_number">Batch Number *</Label>
              <Input
                id="batch_number"
                value={receiveData.batch_number}
                onChange={(e) =>
                  setReceiveData({ ...receiveData, batch_number: e.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="expiry_date">Expiry Date (Optional)</Label>
              <Input
                id="expiry_date"
                type="date"
                value={receiveData.expiry_date}
                onChange={(e) =>
                  setReceiveData({ ...receiveData, expiry_date: e.target.value })
                }
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setReceiveDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Receive Order</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {paymentPO && (
        <PaymentModal
          open={paymentModalOpen}
          onClose={() => {
            setPaymentModalOpen(false);
            setPaymentPO(null);
          }}
          onSuccess={() => {
            fetchPurchaseOrders();
          }}
          entityType="purchase_order"
          entityId={paymentPO.id}
          dueAmount={paymentPO.balance_due}
          totalAmount={paymentPO.total_amount || 0}
          recipientName={paymentPO.supplier?.name || "Unknown Supplier"}
          supplierId={paymentPO.supplier?.id}
        />
      )}

      <ReceiptModal
        open={receiptModalOpen}
        onClose={() => setReceiptModalOpen(false)}
        paymentId={selectedPaymentId}
      />
    </div>
  );
};

export default Purchasing;
