import { useEffect, useState } from "react";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Search, Filter, DollarSign, Download, Eye, RefreshCw, Plus, Printer } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient } from "@/lib/apiClient";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { PaymentModal } from "@/components/payments/PaymentModal";
import { ReceiptModal } from "@/components/payments/ReceiptModal";

interface PaymentMethod {
    id: string;
    name: string;
}

interface Payment {
    id: string;
    payment_reference: string;
    amount: number;
    unallocated_amount: number;
    currency: string | null;
    paid_at: string;
    direction: "incoming" | "outgoing";
    status: string;
    notes: string | null;
    payment_method: PaymentMethod | null;
    customer: { id: string; name: string } | null;
    supplier: { id: string; name: string } | null;
    allocations?: Array<{
        id: string;
        amount: number;
        allocatable_type: string;
        allocatable_id: string;
        allocatable?: {
            id: string;
            invoice_number?: string;
            po_number?: string;
            sequence?: number;
        };
    }>;
    created_at: string;
}

interface PaginatedPayments {
    data: Payment[];
    current_page: number;
    last_page: number;
    total: number;
    per_page: number;
}

/**
 * Payments Page - Complete Payment Management System
 *
 * Features:
 * - View all payments with pagination (50 per page)
 * - Advanced filtering by search, direction, status, dates
 * - Record new payments via integrated PaymentModal
 * - View detailed payment information with allocations
 * - Generate professional payment receipts
 * - Export functionality (ready for implementation)
 */
const Payments = () => {
    const [payments, setPayments] = useState<Payment[]>([]);
    const [loading, setLoading] = useState(true);
    const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [receiptModalOpen, setReceiptModalOpen] = useState(false);
    const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
    const [receiptPaymentId, setReceiptPaymentId] = useState<string | null>(null);
    const { toast } = useToast();

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);

    // Filter state - start with no filters to show all payments
    const [filters, setFilters] = useState({
        search: "",
        direction: "all",
        status: "all",
        customer_id: "",
        supplier_id: "",
        date_from: "",
        date_to: "",
    });

    useEffect(() => {
        fetchPayments();
    }, [currentPage, filters]);

    const fetchPayments = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            params.append("page", currentPage.toString());
            params.append("per_page", "50"); // Show more payments per page

            // Only add filters if they have actual values (not empty strings or "all")
            if (filters.search && filters.search.trim()) params.append("search", filters.search.trim());
            if (filters.direction && filters.direction !== "" && filters.direction !== "all") params.append("direction", filters.direction);
            if (filters.status && filters.status !== "" && filters.status !== "all") params.append("status", filters.status);
            if (filters.customer_id && filters.customer_id.trim()) params.append("customer_id", filters.customer_id.trim());
            if (filters.supplier_id && filters.supplier_id.trim()) params.append("supplier_id", filters.supplier_id.trim());
            if (filters.date_from && filters.date_from.trim()) params.append("date_from", filters.date_from.trim());
            if (filters.date_to && filters.date_to.trim()) params.append("date_to", filters.date_to.trim());

            const data = await apiClient.get<PaginatedPayments>(`/payments?${params.toString()}`);

            setPayments(data.data);
            setCurrentPage(data.current_page);
            setTotalPages(data.last_page);
            setTotal(data.total);
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to fetch payments",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const viewPaymentDetails = async (payment: Payment) => {
        setSelectedPayment(payment);
        setDetailsDialogOpen(true);

        // Fetch full payment details with allocations
        try {
            const fullPayment = await apiClient.get<Payment>(`/payments/${payment.id}`);
            setSelectedPayment(fullPayment);
        } catch (error: any) {
            toast({
                title: "Error",
                description: "Failed to load payment details",
                variant: "destructive",
            });
        }
    };

    const handleFilterChange = (key: string, value: string) => {
        setFilters((prev) => ({ ...prev, [key]: value }));
        setCurrentPage(1); // Reset to page 1 on filter change
    };

    const clearFilters = () => {
        setFilters({
            search: "",
            direction: "all",
            status: "all",
            customer_id: "",
            supplier_id: "",
            date_from: "",
            date_to: "",
        });
        setCurrentPage(1);
    };

    const getStatusBadgeVariant = (status: string) => {
        switch (status) {
            case "completed":
                return "default";
            case "pending":
                return "secondary";
            case "failed":
                return "destructive";
            case "cancelled":
                return "outline";
            default:
                return "outline";
        }
    };

    const getDirectionBadge = (direction: string) => {
        return direction === "incoming" ? (
            <Badge className="bg-green-500">Incoming</Badge>
        ) : (
            <Badge className="bg-orange-500">Outgoing</Badge>
        );
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold">All Payments</h1>
                    <p className="text-muted-foreground">
                        View and manage all payment transactions
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button onClick={() => setPaymentModalOpen(true)}>
                        <Plus className="mr-2 h-4 w-4" />
                        Record Payment
                    </Button>
                    <Button variant="outline" onClick={fetchPayments}>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Refresh
                    </Button>
                </div>
            </div>

            {/* Filters */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Filter className="h-5 w-5" />
                        Filters
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-4 md:grid-cols-4">
                        <div className="space-y-2">
                            <Label htmlFor="search">Search</Label>
                            <div className="relative">
                                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="search"
                                    placeholder="Reference, notes..."
                                    value={filters.search}
                                    onChange={(e) => handleFilterChange("search", e.target.value)}
                                    className="pl-8"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="direction">Direction</Label>
                            <Select
                                value={filters.direction}
                                onValueChange={(value) => handleFilterChange("direction", value)}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="All directions" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All directions</SelectItem>
                                    <SelectItem value="incoming">Incoming</SelectItem>
                                    <SelectItem value="outgoing">Outgoing</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="status">Status</Label>
                            <Select
                                value={filters.status}
                                onValueChange={(value) => handleFilterChange("status", value)}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="All statuses" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All statuses</SelectItem>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="completed">Completed</SelectItem>
                                    <SelectItem value="failed">Failed</SelectItem>
                                    <SelectItem value="cancelled">Cancelled</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="date_from">Date From</Label>
                            <Input
                                id="date_from"
                                type="date"
                                value={filters.date_from}
                                onChange={(e) => handleFilterChange("date_from", e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="date_to">Date To</Label>
                            <Input
                                id="date_to"
                                type="date"
                                value={filters.date_to}
                                onChange={(e) => handleFilterChange("date_to", e.target.value)}
                            />
                        </div>

                        <div className="flex items-end">
                            <Button variant="outline" onClick={clearFilters} className="w-full">
                                Clear Filters
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Payments Table */}
            <Card>
        <CardHeader>
            <div className="flex items-center justify-between">
                <CardTitle>
                    All Payments ({total})
                    {Object.values(filters).some(value =>
                        value && (typeof value === 'string' ? value.trim() : true)
                    ) && (
                        <span className="ml-2 text-sm text-muted-foreground font-normal">
                            (filtered)
                        </span>
                    )}
                </CardTitle>
                <Button variant="outline" size="sm">
                    <Download className="mr-2 h-4 w-4" />
                    Export
                </Button>
            </div>
        </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="space-y-2">
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                            <Skeleton className="h-10 w-full" />
                        </div>
                    ) : payments.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                            <DollarSign className="h-12 w-12 text-muted-foreground mb-4" />
                            <p className="text-muted-foreground">
                                No payments found. Adjust your filters or add your first payment.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Reference</TableHead>
                                            <TableHead>Date</TableHead>
                                            <TableHead>Direction</TableHead>
                                            <TableHead>Customer/Supplier</TableHead>
                                            <TableHead>Amount</TableHead>
                                            <TableHead>Method</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {payments.map((payment) => (
                                            <TableRow key={payment.id}>
                                                <TableCell className="font-medium">
                                                    {payment.payment_reference || "-"}
                                                </TableCell>
                                                <TableCell>{format(new Date(payment.paid_at), "MMM dd, yyyy")}</TableCell>
                                                <TableCell>{getDirectionBadge(payment.direction)}</TableCell>
                                                <TableCell>
                                                    {payment.customer?.name || payment.supplier?.name || "-"}
                                                </TableCell>
                                                <TableCell className="font-semibold">
                                                    PKR {payment.amount.toLocaleString()}
                                                    {payment.unallocated_amount > 0 && (
                                                        <span className="text-xs text-orange-500 ml-2">
                                                            (PKR {payment.unallocated_amount.toLocaleString()} unallocated)
                                                        </span>
                                                    )}
                                                </TableCell>
                                                <TableCell>{payment.payment_method?.name || "-"}</TableCell>
                                                <TableCell>
                                                    <Badge variant={getStatusBadgeVariant(payment.status)}>
                                                        {payment.status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-1">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => viewPaymentDetails(payment)}
                                                            title="View Details"
                                                        >
                                                            <Eye className="h-4 w-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => {
                                                                setReceiptPaymentId(payment.id);
                                                                setReceiptModalOpen(true);
                                                            }}
                                                            title="Print Receipt"
                                                        >
                                                            <Printer className="h-4 w-4" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Pagination */}
                            {totalPages > 1 && (
                                <div className="flex items-center justify-between mt-4">
                                    <p className="text-sm text-muted-foreground">
                                        Page {currentPage} of {totalPages}
                                    </p>
                                    <div className="flex gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                            disabled={currentPage === 1}
                                        >
                                            Previous
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                            disabled={currentPage === totalPages}
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </CardContent>
            </Card>

            {/* Payment Details Dialog */}
            <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
                <DialogContent className="max-w-2xl">
                    <DialogHeader>
                        <DialogTitle>Payment Details</DialogTitle>
                    </DialogHeader>

                    {selectedPayment && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <Label className="text-muted-foreground">Reference</Label>
                                    <p className="font-semibold">{selectedPayment.payment_reference || "-"}</p>
                                </div>
                                <div>
                                    <Label className="text-muted-foreground">Date</Label>
                                    <p className="font-semibold">
                                        {format(new Date(selectedPayment.paid_at), "MMM dd, yyyy")}
                                    </p>
                                </div>
                                <div>
                                    <Label className="text-muted-foreground">Direction</Label>
                                    <div className="mt-1">{getDirectionBadge(selectedPayment.direction)}</div>
                                </div>
                                <div>
                                    <Label className="text-muted-foreground">Status</Label>
                                    <div className="mt-1">
                                        <Badge variant={getStatusBadgeVariant(selectedPayment.status)}>
                                            {selectedPayment.status}
                                        </Badge>
                                    </div>
                                </div>
                                <div>
                                    <Label className="text-muted-foreground">Amount</Label>
                                    <p className="font-semibold text-lg">
                                        PKR {selectedPayment.amount.toLocaleString()}
                                    </p>
                                </div>
                                <div>
                                    <Label className="text-muted-foreground">Payment Method</Label>
                                    <p className="font-semibold">{selectedPayment.payment_method?.name || "-"}</p>
                                </div>
                                {selectedPayment.customer && (
                                    <div>
                                        <Label className="text-muted-foreground">Customer</Label>
                                        <p className="font-semibold">{selectedPayment.customer.name}</p>
                                    </div>
                                )}
                                {selectedPayment.supplier && (
                                    <div>
                                        <Label className="text-muted-foreground">Supplier</Label>
                                        <p className="font-semibold">{selectedPayment.supplier.name}</p>
                                    </div>
                                )}
                            </div>

                            {selectedPayment.notes && (
                                <div>
                                    <Label className="text-muted-foreground">Notes</Label>
                                    <p className="text-sm mt-1">{selectedPayment.notes}</p>
                                </div>
                            )}

                            {selectedPayment.unallocated_amount > 0 && (
                                <div className="p-3 bg-orange-50 border border-orange-200 rounded-md">
                                    <p className="text-sm text-orange-800">
                                        <strong>Unallocated Amount:</strong> PKR{" "}
                                        {selectedPayment.unallocated_amount.toLocaleString()}
                                    </p>
                                </div>
                            )}

                            {/* Payment Allocations */}
                            {selectedPayment.allocations && selectedPayment.allocations.length > 0 && (
                                <div className="space-y-3">
                                    <Label className="text-muted-foreground font-semibold">Payment Allocations</Label>
                                    <div className="space-y-2">
                                        {selectedPayment.allocations.map((allocation, index) => (
                                            <div key={allocation.id} className="flex justify-between items-center p-3 bg-muted/30 rounded-md">
                                                <div className="flex flex-col">
                                                    <span className="font-medium">
                                                        {allocation.allocatable_type.includes("SalesInvoice") && "Invoice"}
                                                        {allocation.allocatable_type.includes("PurchaseOrder") && "Purchase Order"}
                                                        {allocation.allocatable_type.includes("Installment") && `Installment #${allocation.allocatable?.sequence}`}
                                                    </span>
                                                    <span className="text-sm text-muted-foreground">
                                                        {allocation.allocatable?.invoice_number && `Invoice #${allocation.allocatable.invoice_number}`}
                                                        {allocation.allocatable?.po_number && `PO #${allocation.allocatable.po_number}`}
                                                    </span>
                                                </div>
                                                <span className="font-semibold text-green-600">
                                                    PKR {allocation.amount.toLocaleString()}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </DialogContent>
            </Dialog>

            {/* Payment Modal */}
            <PaymentModal
                open={paymentModalOpen}
                onClose={() => setPaymentModalOpen(false)}
                onSuccess={() => {
                    setPaymentModalOpen(false);
                    fetchPayments(); // Refresh the payments list
                    toast({
                        title: "Success",
                        description: "Payment recorded successfully",
                    });
                }}
                entityType="customer" // Default to customer payments
                entityId=""
                dueAmount={0}
                totalAmount={0}
                recipientName=""
                customerId={undefined}
                supplierId={undefined}
            />

            {/* Receipt Modal */}
            <ReceiptModal
                paymentId={receiptPaymentId}
                open={receiptModalOpen}
                onClose={() => setReceiptModalOpen(false)}
            />
        </div>
    );
};

export default Payments;
