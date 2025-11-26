import { useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";
import Barcode from "react-barcode";

interface Product {
    id: string;
    title: string;
    sku: string | null;
    isbn: string | null;
    sell_price: number;
}

interface BarcodeModalProps {
    product: Product | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function BarcodeModal({ product, open, onOpenChange }: BarcodeModalProps) {
    const printRef = useRef<HTMLDivElement>(null);

    const handlePrint = () => {
        if (!printRef.current) return;

        const printContent = printRef.current.innerHTML;
        const originalContents = document.body.innerHTML;

        const printWindow = window.open('', '', 'height=600,width=800');
        if (printWindow) {
            printWindow.document.write('<html><head><title>Print Barcode</title>');
            printWindow.document.write('<style>body { display: flex; justify-content: center; align-items: center; height: 100vh; }</style>');
            printWindow.document.write('</head><body>');
            printWindow.document.write(printContent);
            printWindow.document.write('</body></html>');
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        }
    };

    if (!product) return null;

    // Prefer SKU, then ISBN, then ID
    const barcodeValue = product.sku || product.isbn || product.id;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Product Barcode</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col items-center justify-center p-6 space-y-4">
                    <div ref={printRef} className="flex flex-col items-center p-4 border rounded-lg bg-white">
                        <h3 className="text-lg font-bold mb-1">{product.title}</h3>
                        <Barcode value={barcodeValue} width={1.5} height={50} fontSize={14} />
                        <p className="mt-1 font-semibold">${product.sell_price}</p>
                    </div>

                    <div className="flex justify-end w-full pt-4">
                        <Button onClick={handlePrint}>
                            <Printer className="mr-2 h-4 w-4" />
                            Print Label
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
