import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { apiClient } from "@/lib/apiClient";
import { format } from "date-fns";

interface Product {
    id: string;
    title: string;
}

interface InventoryLog {
    id: string;
    type: string;
    quantity: number;
    reason: string | null;
    created_at: string;
    user?: { name: string };
}

interface ProductHistoryModalProps {
    product: Product | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function ProductHistoryModal({ product, open, onOpenChange }: ProductHistoryModalProps) {
    const [logs, setLogs] = useState<InventoryLog[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (open && product) {
            fetchHistory();
        }
    }, [open, product]);

    const fetchHistory = async () => {
        if (!product) return;
        setLoading(true);
        try {
            const data = await apiClient.get<InventoryLog[]>(`/products/${product.id}/history`);
            setLogs(data);
        } catch (error) {
            console.error("Failed to fetch history", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Product History - {product?.title}</DialogTitle>
                </DialogHeader>

                <div className="mt-4">
                    {loading ? (
                        <div className="text-center py-4">Loading history...</div>
                    ) : logs.length === 0 ? (
                        <div className="text-center py-4 text-muted-foreground">No history found for this product.</div>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Quantity</TableHead>
                                    <TableHead>Reason</TableHead>
                                    <TableHead>User</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {logs.map((log) => (
                                    <TableRow key={log.id}>
                                        <TableCell>{format(new Date(log.created_at), "MMM d, yyyy HH:mm")}</TableCell>
                                        <TableCell className="capitalize">{log.type}</TableCell>
                                        <TableCell className={log.quantity > 0 ? "text-green-600" : "text-red-600"}>
                                            {log.quantity > 0 ? "+" : ""}{log.quantity}
                                        </TableCell>
                                        <TableCell>{log.reason || "-"}</TableCell>
                                        <TableCell>{log.user?.name || "-"}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
