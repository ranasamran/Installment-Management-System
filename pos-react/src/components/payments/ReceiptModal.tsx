import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Printer } from "lucide-react";
import { apiClient } from "@/lib/apiClient";
import { format } from "date-fns";

interface ReceiptModalProps {
    paymentId: string | null;
    open: boolean;
    onClose: () => void;
}

interface PaymentDetails {
    id: string;
    payment_reference: string | null;
    amount: number;
    paid_at: string;
    customer?: { name: string };
    supplier?: { name: string };
    payment_method?: { name: string };
    allocations: Array<{
        allocatable_type: string;
        amount: number;
        allocatable?: {
            sequence?: number; // For installments
            invoice_number?: string; // For invoices
            po_number?: string; // For purchase orders
        };
    }>;
}

export function ReceiptModal({ paymentId, open, onClose }: ReceiptModalProps) {
    const [payment, setPayment] = useState<PaymentDetails | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (open && paymentId) {
            fetchPaymentDetails(paymentId);
        } else {
            setPayment(null);
        }
    }, [open, paymentId]);

    const fetchPaymentDetails = async (id: string) => {
        setLoading(true);
        try {
            const data = await apiClient.get<PaymentDetails>(`/payments/${id}`);
            setPayment(data);
        } catch (error) {
            console.error("Failed to fetch payment details", error);
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    if (!open) return null;

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center justify-between print:hidden">
                        <span>Payment Receipt</span>
                        <Button variant="outline" size="sm" onClick={handlePrint}>
                            <Printer className="mr-2 h-4 w-4" /> Print
                        </Button>
                    </DialogTitle>
                </DialogHeader>

                <div className="space-y-6 p-4 border rounded-lg bg-white print:border-none print:p-0" id="printable-receipt">
                    {loading ? (
                        <div className="space-y-4">
                            <Skeleton className="h-8 w-1/2 mx-auto" />
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-20 w-full" />
                        </div>
                    ) : payment ? (
                        <>
                            <div className="text-center border-b pb-4">
                                <h2 className="text-xl font-bold">Payment Receipt</h2>
                                <p className="text-sm text-muted-foreground">
                                    {format(new Date(payment.paid_at), "PPP p")}
                                </p>
                                {payment.payment_reference && (
                                    <p className="text-xs text-muted-foreground mt-1">Ref: {payment.payment_reference}</p>
                                )}
                            </div>

                            <div className="space-y-4">
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Received From:</span>
                                    <span className="font-medium">{payment.customer?.name || payment.supplier?.name || "N/A"}</span>
                                </div>

                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Amount:</span>
                                    <span className="font-bold text-lg">PKR {payment.amount}</span>
                                </div>

                                {payment.payment_method && (
                                    <div className="flex justify-between text-sm">
                                        <span className="text-muted-foreground">Method:</span>
                                        <span>{payment.payment_method.name}</span>
                                    </div>
                                )}

                                <div className="border-t pt-4 mt-4">
                                    <p className="text-xs font-semibold text-muted-foreground mb-2">Payment For:</p>
                                    {payment.allocations.map((allocation, idx) => (
                                        <div key={idx} className="flex justify-between text-sm">
                                            <span>
                                                {allocation.allocatable_type.includes("Installment")
                                                    ? `Installment #${allocation.allocatable?.sequence}`
                                                    : allocation.allocatable_type.includes("PurchaseOrder")
                                                        ? `PO #${allocation.allocatable?.po_number}`
                                                        : "Invoice Payment"}
                                            </span>
                                            <span>PKR {allocation.amount}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="text-center pt-8 text-xs text-muted-foreground print:mt-12">
                                <p>Thank you for your business!</p>
                            </div>
                        </>
                    ) : (
                        <div className="text-center py-8 text-muted-foreground">Failed to load receipt</div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
