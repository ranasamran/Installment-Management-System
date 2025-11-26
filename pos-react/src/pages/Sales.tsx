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
import { Plus, Eye, Trash2, DollarSign, Download } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { generateInvoicePDF } from "@/utils/pdfGenerator";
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
import { ProductSearchInput } from "@/components/ProductSearchInput";
import { AdvancedFilterPanel, FilterConfig } from "@/components/AdvancedFilterPanel";

interface SalesInvoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  customer_id: string;
  subtotal: number;
  discount_percentage: number | null;
  discount_amount: number | null;
  total_amount: number;
  amount_paid: number | null;
  balance_due: number;
  status: string;
  customer: { name: string } | null;
  installment_plan?: { id: string } | null;
  items?: SalesItem[];
}

interface Product {
  id: string;
  title: string;
  sku: string | null;
}

interface Customer {
  id: string;
  name: string;
}

interface Batch {
  id: string;
  batch_number: string;
  quantity: number;
  cost_price: number;
  product_id: string;
}

interface SalesItem {
  product_id: string;
  batch_id: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  profit: number;
  cost_price?: number;
  product?: Product;
  batch?: Batch;
}

const Sales = () => {
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [batches, setBatches] = useState<Record<string, Batch[]>>({});
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<SalesInvoice | null>(null);
  const [invoiceItems, setInvoiceItems] = useState<SalesItem[]>([]);
  const [filterValues, setFilterValues] = useState<Record<string, any>>({});
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    customer_id: "",
    invoice_date: new Date().toISOString().split("T")[0],
    discount_percentage: 0,
    notes: "",
    amount_paid: 0,
  });

  const [items, setItems] = useState<SalesItem[]>([
    {
      product_id: "",
      batch_id: "",
      quantity: 1,
      unit_price: 0,
      total_price: 0,
      profit: 0,
    },
  ]);

  useEffect(() => {
    fetchSalesInvoices();
    fetchProducts();
    fetchCustomers();
  }, []);

  const fetchSalesInvoices = async () => {
    try {
      const data = await apiClient.get<SalesInvoice[]>("/sales-invoices");
      setSalesInvoices(data);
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
    try {
      const response = await apiClient.get<any>("/products");
      // Handle both direct array response and paginated response
      const productsData = Array.isArray(response) ? response : (response.data || []);
      setProducts(productsData);
    } catch (error: any) {
      console.error("Failed to fetch products:", error);
      toast({
        title: "Error",
        description: "Failed to load products",
        variant: "destructive",
      });
      setProducts([]); // Ensure products is always an array
    }
  };

  const fetchCustomers = async () => {
    const data = await apiClient.get<Customer[]>("/customers");
    setCustomers(data);
  };

  const fetchBatchesForProduct = async (productId: string) => {
    const data = await apiClient.get<Batch[]>(`/batches?product_id=${productId}`);
    if (data) {
      setBatches((prev) => ({ ...prev, [productId]: data.filter((batch) => batch.quantity > 0) }));
    }
  };

  const addItem = () => {
    setItems([
      ...items,
      {
        product_id: "",
        batch_id: "",
        quantity: 1,
        unit_price: 0,
        total_price: 0,
        profit: 0,
      },
    ]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = async (index: number, field: keyof SalesItem, value: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };

    if (field === "product_id" && value) {
      await fetchBatchesForProduct(value);
      newItems[index].batch_id = "";
      newItems[index].unit_price = 0;
    }

    if (field === "batch_id" && value) {
      const productBatches = batches[newItems[index].product_id];
      const selectedBatch = productBatches?.find((b) => b.id === value);
      if (selectedBatch) {
        newItems[index].unit_price = selectedBatch.cost_price;
        newItems[index].cost_price = selectedBatch.cost_price;
      }
    }

    if (field === "quantity" || field === "unit_price" || field === "batch_id") {
      newItems[index].total_price = newItems[index].quantity * newItems[index].unit_price;
      newItems[index].profit =
        (newItems[index].unit_price - (newItems[index].cost_price ?? 0)) * newItems[index].quantity;
    }

    setItems(newItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (items.length === 0 || items.some((item) => !item.product_id || !item.batch_id)) {
      toast({
        title: "Error",
        description: "Please add at least one product with batch",
        variant: "destructive",
      });
      return;
    }

    try {
      const subtotal = items.reduce((sum, item) => sum + item.total_price, 0);
      const discountAmount = (subtotal * formData.discount_percentage) / 100;
      const totalAmount = subtotal - discountAmount;
      const invoiceNumber = `INV-${Date.now()}`;

      await apiClient.post("/sales-invoices", {
        customer_id: formData.customer_id,
        invoice_date: formData.invoice_date,
        discount_percentage: formData.discount_percentage,
        discount_amount: discountAmount,
        subtotal,
        total_amount: totalAmount,
        notes: formData.notes || null,
        amount_paid: formData.amount_paid,
        items: items.map((item) => ({
          product_id: item.product_id,
          batch_id: item.batch_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
        })),
      });

      toast({
        title: "Success",
        description: "Sales invoice created successfully",
      });

      setDialogOpen(false);
      resetForm();
      fetchSalesInvoices();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const viewInvoiceItems = async (invoice: SalesInvoice) => {
    try {
      const data = await apiClient.get<SalesInvoice>(`/sales-invoices/${invoice.id}`);

      setInvoiceItems(data.items || []);
      setSelectedInvoice(data);
      setViewDialogOpen(true);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDownloadPDF = async () => {
    if (!selectedInvoice) return;

    try {
      // Fetch settings for company info
      const settingsData = (await apiClient.get<any>("/settings")) ?? {};

      const pdfData = {
        invoice_number: selectedInvoice.invoice_number,
        invoice_date: selectedInvoice.invoice_date,
        customer_name: selectedInvoice.customer?.name || "",
        items: invoiceItems.map((item) => ({
          product_title: item.product?.title || "",
          quantity: item.quantity,
          unit_price: item.unit_price,
          total_price: item.total_price,
        })),
        subtotal: selectedInvoice.subtotal,
        discount_percentage: selectedInvoice.discount_percentage || 0,
        discount_amount: selectedInvoice.discount_amount || 0,
        total_amount: selectedInvoice.total_amount,
        company_name: settingsData?.company_name || "",
        company_address: settingsData?.company_address || "",
        company_phone: settingsData?.company_phone || "",
        company_email: settingsData?.company_email || "",
      };
      debugger;
      generateInvoicePDF(pdfData);

      toast({
        title: "Success",
        description: "Invoice PDF downloaded successfully",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to generate PDF",
        variant: "destructive",
      });
    }
  };

  const resetForm = () => {
    setFormData({
      customer_id: "",
      invoice_date: new Date().toISOString().split("T")[0],
      discount_percentage: 0,
      notes: "",
      amount_paid: 0,
    });
    setItems([
      {
        product_id: "",
        batch_id: "",
        quantity: 1,
        unit_price: 0,
        total_price: 0,
        profit: 0,
      },
    ]);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "paid":
        return <Badge className="bg-success">Paid</Badge>;
      case "pending":
        return <Badge variant="outline">Pending</Badge>;
      case "partial":
        return <Badge className="bg-warning">Partial</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  const calculateSubtotal = () => items.reduce((sum, item) => sum + item.total_price, 0);
  const calculateDiscount = () => (calculateSubtotal() * formData.discount_percentage) / 100;
  const calculateTotal = () => calculateSubtotal() - calculateDiscount();
  const calculateTotalProfit = () => items.reduce((sum, item) => sum + item.profit, 0);

  // Filter configuration
  const filterConfig: FilterConfig[] = [
    {
      type: "text",
      key: "search",
      label: "Search",
      placeholder: "Search by invoice number or customer...",
    },
    {
      type: "select",
      key: "customer_id",
      label: "Customer",
      options: customers.map((c) => ({ label: c.name, value: c.id })),
    },
    {
      type: "select",
      key: "status",
      label: "Status",
      options: [
        { label: "Paid", value: "paid" },
        { label: "Partial", value: "partial" },
        { label: "Unpaid", value: "unpaid" },
      ],
    },
    {
      type: "daterange",
      key: "invoice_date",
      label: "Invoice Date",
    },
  ];

  // Filter invoices based on filter values
  const filteredInvoices = useMemo(() => {
    let filtered = [...salesInvoices];

    // Text search
    if (filterValues.search) {
      const search = filterValues.search.toLowerCase();
      filtered = filtered.filter(
        (inv) =>
          inv.invoice_number.toLowerCase().includes(search) ||
          inv.customer?.name.toLowerCase().includes(search)
      );
    }

    // Customer filter
    if (filterValues.customer_id) {
      filtered = filtered.filter((inv) => inv.customer_id === filterValues.customer_id);
    }

    // Status filter
    if (filterValues.status) {
      filtered = filtered.filter((inv) => inv.status === filterValues.status);
    }

    // Date range filter
    if (filterValues.invoice_date_from) {
      filtered = filtered.filter(
        (inv) => new Date(inv.invoice_date) >= new Date(filterValues.invoice_date_from)
      );
    }
    if (filterValues.invoice_date_to) {
      filtered = filtered.filter(
        (inv) => new Date(inv.invoice_date) <= new Date(filterValues.invoice_date_to)
      );
    }

    return filtered;
  }, [salesInvoices, filterValues, customers]);

  const handleFilterReset = () => {
    setFilterValues({});
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Sales</h1>
          <p className="text-muted-foreground">Manage sales invoices and customer orders</p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={resetForm}>
              <Plus className="mr-2 h-4 w-4" />
              Create Invoice
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Sales Invoice</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="customer">Customer *</Label>
                  <Select
                    value={formData.customer_id}
                    onValueChange={(value) => setFormData({ ...formData, customer_id: value })}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select customer" />
                    </SelectTrigger>
                    <SelectContent>
                      {customers.map((customer) => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="invoice_date">Invoice Date *</Label>
                  <Input
                    id="invoice_date"
                    type="date"
                    value={formData.invoice_date}
                    onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })}
                    required
                  />
                </div>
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
                    <CardContent className="pt-6 space-y-4">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2">
                          <Label>Product *</Label>
                          {item.product_id ? (
                            <div className="flex items-center justify-between p-2 border rounded-md">
                              <div>
                                <p className="font-medium">
                                  {Array.isArray(products) ? (products.find((p) => p.id === item.product_id)?.title || item.product_id) : item.product_id}
                                </p>
                                {Array.isArray(products) && products.find((p) => p.id === item.product_id)?.sku && (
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
                              }}
                              placeholder="Search by name, SKU, ISBN, or author..."
                            />
                          )}
                        </div>
                        <div className="space-y-2">
                          <Label>Batch *</Label>
                          <Select
                            value={item.batch_id}
                            onValueChange={(value) => updateItem(index, "batch_id", value)}
                            required
                            disabled={!item.product_id}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select batch" />
                            </SelectTrigger>
                            <SelectContent>
                              {batches[item.product_id]?.map((batch) => (
                                <SelectItem key={batch.id} value={batch.id}>
                                  {batch.batch_number} (Qty: {batch.quantity}, Cost: PKR{" "}
                                  {batch.cost_price})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid gap-4 md:grid-cols-3">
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
                        <div className="space-y-2">
                          <Label>Unit Cost (PKR)</Label>
                          <Input type="number" value={item.unit_price} disabled />
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <div className="text-sm text-muted-foreground">
                            Total: PKR {item.total_price}
                          </div>
                          <div
                            className={`text-sm ${item.profit >= 0 ? "text-success" : "text-destructive"
                              }`}
                          >
                            Profit: PKR {item.profit} (
                            {item.unit_price > 0
                              ? (
                                ((item.unit_price - item.unit_price) / item.unit_price) *
                                100
                              ).toFixed(1)
                              : 0}
                            %)
                          </div>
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
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="discount">Discount (%)</Label>
                  <Input
                    id="discount"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={formData.discount_percentage}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        discount_percentage: parseFloat(e.target.value) || 0,
                      })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="amount_paid">Paid Amount (PKR)</Label>
                  <Input
                    id="amount_paid"
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.amount_paid}
                    onChange={(e) =>
                      setFormData({ ...formData, amount_paid: parseFloat(e.target.value) || 0 })
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                />
              </div>

              <div className="bg-muted p-4 rounded-lg space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Subtotal:</span>
                  <span>PKR {calculateSubtotal().toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Discount ({formData.discount_percentage}%):</span>
                  <span>- PKR {calculateDiscount().toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold">
                  <span>Total:</span>
                  <span>PKR {calculateTotal().toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm text-success">
                  <span>Expected Profit:</span>
                  <span>PKR {calculateTotalProfit().toFixed(2)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Create Invoice</Button>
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
            <CardTitle>Sales Invoices</CardTitle>
            {filteredInvoices.length !== salesInvoices.length && (
              <span className="text-sm text-muted-foreground">
                Showing {filteredInvoices.length} of {salesInvoices.length} invoices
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
          ) : filteredInvoices.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              {salesInvoices.length === 0
                ? "No sales invoices found. Create your first invoice to get started."
                : "No invoices match your filters. Try adjusting your search criteria."}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Campus</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell className="font-medium">{invoice.invoice_number}</TableCell>
                    <TableCell>{invoice.customer?.name || "-"}</TableCell>
                    <TableCell>{format(new Date(invoice.invoice_date), "MMM dd, yyyy")}</TableCell>
                    <TableCell>PKR {invoice.total_amount}</TableCell>
                    <TableCell>PKR {invoice.amount_paid || 0}</TableCell>
                    <TableCell>PKR {invoice.balance_due}</TableCell>
                    <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => viewInvoiceItems(invoice)}>
                        <Eye className="h-4 w-4" />
                      </Button>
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
            <div className="flex items-center justify-between">
              <DialogTitle>Invoice Details - {selectedInvoice?.invoice_number}</DialogTitle>
              <Button variant="outline" size="sm" onClick={handleDownloadPDF}>
                <Download className="mr-2 h-4 w-4" />
                Download PDF
              </Button>
            </div>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label className="text-muted-foreground">Customer</Label>
                <p className="font-medium">{selectedInvoice?.customer?.name}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Invoice Date</Label>
                <p className="font-medium">
                  {selectedInvoice && format(new Date(selectedInvoice.invoice_date), "MMM dd, yyyy")}
                </p>
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Profit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoiceItems.map((item, index) => (
                  <TableRow key={index}>
                    <TableCell>{item.product?.title}</TableCell>
                    <TableCell>{item.quantity}</TableCell>
                    <TableCell>PKR {item.unit_price}</TableCell>
                    <TableCell>PKR {item.total_price}</TableCell>
                    <TableCell className="text-success">PKR {item.profit}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="bg-muted p-4 rounded-lg space-y-2">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>PKR {selectedInvoice?.subtotal}</span>
              </div>
              {selectedInvoice?.discount_amount && (
                <div className="flex justify-between">
                  <span>Discount:</span>
                  <span>- PKR {selectedInvoice.discount_amount}</span>
                </div>
              )}
              <div className="flex justify-between font-bold">
                <span>Total:</span>
                <span>PKR {selectedInvoice?.total_amount}</span>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Sales;
