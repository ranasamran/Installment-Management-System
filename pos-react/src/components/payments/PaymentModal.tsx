import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/lib/apiClient";

interface PaymentMethod {
    id: string;
    name: string;
    type: string;
}

interface PaymentModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
    entityType: "installment" | "purchase_order" | "sales_invoice" | "customer" | "supplier";
    entityId: string;
    dueAmount: number;
    totalAmount: number;
    recipientName: string;
    customerId?: string;
    supplierId?: string;
}

export function PaymentModal({
    open,
    onClose,
    onSuccess,
    entityType,
    entityId,
    dueAmount,
    totalAmount,
    recipientName,
    customerId,
    supplierId,
}: PaymentModalProps) {
    const [loading, setLoading] = useState(false);
    const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
    const [loadingMethods, setLoadingMethods] = useState(false);
    const { toast } = useToast();
    const [formData, setFormData] = useState({
        amount: "",
        payment_method_id: "",
        payment_reference: "",
        paid_at: new Date().toISOString().split("T")[0],
        notes: "",
    });

    // Fetch payment methods
    useEffect(() => {
        const fetchPaymentMethods = async () => {
            setLoadingMethods(true);
            try {
                const data = await apiClient.get<PaymentMethod[]>("/payment-methods");
                setPaymentMethods(data);
                // Set first method as default if available
                if (data.length > 0 && !formData.payment_method_id) {
                    setFormData(prev => ({ ...prev, payment_method_id: data[0].id }));
                }
            } catch (error) {
                console.error("Failed to fetch payment methods:", error);
                toast({
                    title: "Warning",
                    description: "Could not load payment methods",
                    variant: "destructive",
                });
            } finally {
                setLoadingMethods(false);
            }
        };

        if (open) {
            fetchPaymentMethods();
        }
    }, [open]);

    // Reset form when modal opens
    useEffect(() => {
        if (open) {
            setFormData({
                amount: dueAmount.toString(),
                payment_method_id: paymentMethods.length > 0 ? paymentMethods[0].id : "",
                payment_reference: `PAY-${Date.now()}`,
                paid_at: new Date().toISOString().split("T")[0],
                notes: "",
            });
        }
    }, [open, dueAmount, paymentMethods]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const amount = parseFloat(formData.amount);
            if (isNaN(amount) || amount <= 0) {
                throw new Error("Please enter a valid amount");
            }

            if (amount > dueAmount + 0.01) { // Allow tiny float margin
                throw new Error(`Amount cannot exceed the due balance of PKR ${dueAmount}`);
            }

            // Determine direction based on entity type
            const direction = (entityType === "purchase_order" || entityType === "supplier") ? "outgoing" : "incoming";

            // Construct payload matching backend API
            const payload: any = {
                amount: amount,
                payment_method_id: formData.payment_method_id || undefined,
                payment_reference: formData.payment_reference || undefined,
                paid_at: formData.paid_at,
                direction: direction,
                status: "completed",
                notes: formData.notes || undefined,
                customer_id: customerId,
                supplier_id: supplierId,
            };

            // Only add allocations if paying against a specific invoice, order, or installment
            if (entityType !== "customer" && entityType !== "supplier") {
                // Map entity type to allocation type expected by backend
                const allocationType = entityType === "installment"
                    ? "installment"
                    : entityType; // "purchase_order" or "sales_invoice"

                payload.allocations = [
                    {
                        type: allocationType,
                        id: entityId,
                        amount: amount,
                    },
                ];
            }

            await apiClient.post("/payments", payload);

            toast({
                title: "Payment Recorded",
                description: `Successfully recorded payment of PKR ${amount}`,
            });

            onSuccess();
            onClose();
        } catch (error: any) {
            toast({
                title: "Error",
                description: error.message || "Failed to record payment",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden gap-0">
                {/* Blue Header */}
                <div className="bg-gradient-to-r from-primary to-blue-600 px-6 py-3 text-white">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-semibold text-white">Record Payment</DialogTitle>
                        <p className="text-xs text-blue-50/90 mt-0.5">
                            {entityType === "purchase_order" ? "Supplier" : "Customer"}: <span className="font-medium">{recipientName}</span>
                        </p>
                    </DialogHeader>
                </div>

                {/* Form Content */}
                <div className="p-5">
                    {/* Summary Info */}
                    <div className="grid grid-cols-2 gap-3 mb-4 p-3 bg-muted/50 rounded-lg">
                        <div>
                            <Label className="text-xs text-muted-foreground">Total Amount</Label>
                            <div className="text-sm font-medium mt-0.5">PKR {totalAmount.toLocaleString()}</div>
                        </div>
                        <div className="text-right">
                            <Label className="text-xs text-muted-foreground">Balance Due</Label>
                            <div className="text-sm font-bold text-destructive mt-0.5">PKR {dueAmount.toLocaleString()}</div>
                        </div>
                    </div>

                    <form id="payment-form" onSubmit={handleSubmit} className="space-y-3">
                        <div className="space-y-2">
                            <Label htmlFor="amount">Payment Amount *</Label>
                            <Input
                                id="amount"
                                type="number"
                                step="0.01"
                                min="0.01"
                                max={dueAmount}
                                value={formData.amount}
                                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                required
                                placeholder="0.00"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="date">Payment Date *</Label>
                                <Input
                                    id="date"
                                    type="date"
                                    value={formData.paid_at}
                                    onChange={(e) => setFormData({ ...formData, paid_at: e.target.value })}
                                    required
                                />
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="method">Payment Method *</Label>
                                <Select
                                    value={formData.payment_method_id || ""}
                                    onValueChange={(value) => setFormData({ ...formData, payment_method_id: value })}
                                    disabled={loadingMethods}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder={loadingMethods ? "Loading..." : "Select method"} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {paymentMethods.length > 0 && paymentMethods.map((method) => (
                                            <SelectItem key={method.id} value={method.id}>
                                                {method.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="reference">Payment Reference</Label>
                            <Input
                                id="reference"
                                type="text"
                                value={formData.payment_reference}
                                onChange={(e) => setFormData({ ...formData, payment_reference: e.target.value })}
                                placeholder="PAY-12345"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="notes">Notes</Label>
                            <Textarea
                                id="notes"
                                placeholder="Optional notes..."
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                rows={3}
                            />
                        </div>
                    </form>
                </div>

                {/* Footer */}
                <div className="px-5 py-3 bg-muted/30 border-t flex justify-end gap-2">
                    <Button variant="outline" onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button type="submit" form="payment-form" disabled={loading || loadingMethods}>
                        {loading ? "Recording..." : "Confirm Payment"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
