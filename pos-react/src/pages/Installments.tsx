import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Plus, Calendar, TrendingUp, AlertTriangle, Clock, CheckCircle, DollarSign } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiClient } from "@/lib/apiClient";
import { format, isAfter, differenceInDays } from "date-fns";
import { PaymentModal } from "@/components/payments/PaymentModal";
import { ReceiptModal } from "@/components/payments/ReceiptModal";

interface Installment {
  id: string;
  sequence: number;
  due_date: string | null;
  amount: number;
  amount_paid: number;
  balance_due: number;
  status: string;
  payment_allocations?: {
    id: string;
    amount: number;
    created_at: string;
    payment: {
      id: string;
      payment_reference: string;
      paid_at: string;
      payment_method?: {
        name: string;
      };
    };
  }[];
}

interface InstallmentPlan {
  id: string;
  name: string | null;
  status: string;
  total_amount: number;
  number_of_installments: number;
  created_at: string;
  sales_invoice: {
    id: string;
    invoice_number: string;
    balance_due: number;
    total_amount: number;
    customer?: {
      id: string;
      name: string;
    } | null;
  } | null;
  installments: Installment[];
}

interface SalesInvoiceOption {
  id: string;
  invoice_number: string;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  customer?: {
    name: string;
  } | null;
  installment_plan?: InstallmentPlan | null;
}

const Installments = () => {
  const [plans, setPlans] = useState<InstallmentPlan[]>([]);
  const [invoices, setInvoices] = useState<SalesInvoiceOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const { toast } = useToast();

  // Enhanced installment status with overdue detection
  const getInstallmentStatus = (installment: Installment) => {
    if (installment.status === 'paid') return 'paid';
    if (installment.status === 'completed') return 'completed';

    const today = new Date();
    const dueDate = installment.due_date ? new Date(installment.due_date) : null;

    if (!dueDate) return 'pending';

    if (isAfter(today, dueDate)) {
      return 'overdue';
    }

    const daysUntilDue = differenceInDays(dueDate, today);
    if (daysUntilDue <= 7) {
      return 'due_soon';
    }

    return 'pending';
  };

  const getDaysOverdue = (installment: Installment) => {
    if (!installment.due_date) return 0;
    const dueDate = new Date(installment.due_date);
    const today = new Date();
    return Math.max(0, differenceInDays(today, dueDate));
  };

  const [formData, setFormData] = useState({
    sales_invoice_id: "",
    name: "",
    installments: [
      {
        due_date: new Date().toISOString().split("T")[0],
        amount: 0,
      },
    ],
  });

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [selectedInstallment, setSelectedInstallment] = useState<{
    id: string;
    amount: number;
    balance_due: number;
    plan_id: string;
    customer_name: string;
    customer_id?: string;
  } | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);

  useEffect(() => {
    const bootstrap = async () => {
      try {
        await Promise.all([fetchPlans(), fetchInvoices()]);
      } catch (error: any) {
        toast({
          title: "Error",
          description: error.message ?? "Failed to load installment data",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

    bootstrap();
  }, []);

  const fetchPlans = async () => {
    const response = await apiClient.get<{ data?: InstallmentPlan[] } | InstallmentPlan[]>("/installment-plans?per_page=100");
    const normalized = Array.isArray(response) ? response : response.data ?? [];
    setPlans(normalized);
  };

  const fetchInvoices = async () => {
    const data = await apiClient.get<SalesInvoiceOption[]>("/sales-invoices");
    setInvoices(data);
  };

  const selectedInvoice = useMemo(
    () => invoices.find((invoice) => invoice.id === formData.sales_invoice_id),
    [formData.sales_invoice_id, invoices]
  );

  const outstandingAmount = selectedInvoice?.balance_due ?? 0;
  const plannedTotal = formData.installments.reduce((sum, installment) => sum + Number(installment.amount || 0), 0);
  const difference = outstandingAmount - plannedTotal;

  const addInstallmentRow = () => {
    setFormData((prev) => ({
      ...prev,
      installments: [
        ...prev.installments,
        { due_date: prev.installments.at(-1)?.due_date ?? new Date().toISOString().split("T")[0], amount: 0 },
      ],
    }));
  };

  const updateInstallment = (index: number, field: "due_date" | "amount", value: string) => {
    setFormData((prev) => {
      const nextInstallments = [...prev.installments];
      nextInstallments[index] = {
        ...nextInstallments[index],
        [field]: field === "amount" ? Number(value) : value,
      };
      return { ...prev, installments: nextInstallments };
    });
  };

  const removeInstallment = (index: number) => {
    if (formData.installments.length === 1) return;

    setFormData((prev) => ({
      ...prev,
      installments: prev.installments.filter((_, idx) => idx !== index),
    }));
  };

  const resetForm = () => {
    setFormData({
      sales_invoice_id: "",
      name: "",
      installments: [
        {
          due_date: new Date().toISOString().split("T")[0],
          amount: 0,
        },
      ],
    });
    setDialogOpen(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    try {
      await apiClient.post("/installment-plans", {
        sales_invoice_id: formData.sales_invoice_id,
        name: formData.name || null,
        installments: formData.installments.map((installment) => ({
          due_date: installment.due_date || null,
          amount: Number(installment.amount),
        })),
      });

      toast({
        title: "Plan created",
        description: "Installment plan created successfully.",
      });

      resetForm();
      await Promise.all([fetchPlans(), fetchInvoices()]);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message ?? "Failed to create installment plan",
        variant: "destructive",
      });
    }
  };

  const renderStatusBadge = (status: string, installment?: Installment) => {
    // Enhanced status handling for installments
    if (installment) {
      const enhancedStatus = getInstallmentStatus(installment);
      switch (enhancedStatus) {
        case "paid":
          return <Badge variant="default" className="bg-green-100 text-green-800 border-green-300"><CheckCircle className="w-3 h-3 mr-1" />Paid</Badge>;
        case "overdue":
          const daysOverdue = getDaysOverdue(installment);
          return <Badge variant="destructive" className="bg-red-100 text-red-800 border-red-300"><AlertTriangle className="w-3 h-3 mr-1" />Overdue ({daysOverdue}d)</Badge>;
        case "due_soon":
          return <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-300"><Clock className="w-3 h-3 mr-1" />Due Soon</Badge>;
        case "pending":
          return <Badge variant="outline">Pending</Badge>;
        default:
          return <Badge variant="outline">{status}</Badge>;
      }
    }

    // Plan status handling
    switch (status) {
      case "active":
        return <Badge variant="default">Active</Badge>;
      case "completed":
        return <Badge variant="secondary">Completed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const availableInvoices = invoices.filter((invoice) => invoice.balance_due > 0 && !invoice.installment_plan);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Installment Management</h1>
          <p className="text-muted-foreground">Advanced installment tracking with overdue detection and payment allocation</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => {
            // Scroll to aging report
            document.getElementById('aging-report')?.scrollIntoView({ behavior: 'smooth' });
          }}>
            <Calendar className="mr-2 h-4 w-4" />
            Aging Report
          </Button>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New Plan
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Installment Plan</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Invoice *</Label>
                <Select
                  value={formData.sales_invoice_id}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, sales_invoice_id: value }))}
                  required
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select invoice" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableInvoices.length === 0 && (
                      <div className="px-3 py-2 text-sm text-muted-foreground">No invoices with outstanding balance.</div>
                    )}
                    {availableInvoices.map((invoice) => (
                      <SelectItem key={invoice.id} value={invoice.id}>
                        {invoice.invoice_number} • {invoice.customer?.name || "Unknown"} • Outstanding PKR{" "}
                        {invoice.balance_due || 0}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="plan_name">Plan Name</Label>
                <Input
                  id="plan_name"
                  placeholder="e.g., Spring Term Plan"
                  value={formData.name}
                  onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label>Installments</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addInstallmentRow}>
                    <Plus className="mr-2 h-4 w-4" /> Add installment
                  </Button>
                </div>

                {formData.installments.map((installment, index) => (
                  <div key={index} className="grid gap-4 md:grid-cols-3 items-end">
                    <div className="space-y-2">
                      <Label>Due Date</Label>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <Input
                          type="date"
                          value={installment.due_date ?? ""}
                          onChange={(e) => updateInstallment(index, "due_date", e.target.value)}
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Amount (PKR)</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={installment.amount}
                        onChange={(e) => updateInstallment(index, "amount", e.target.value)}
                        required
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => removeInstallment(index)}
                        disabled={formData.installments.length === 1}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {selectedInvoice && (
                <div className="rounded-lg border bg-muted p-4 text-sm space-y-1">
                  <div className="flex justify-between">
                    <span>Outstanding balance:</span>
                    <span className="font-semibold">PKR {outstandingAmount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Planned installments:</span>
                    <span className="font-semibold">PKR {plannedTotal}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Difference:</span>
                    <span className={`font-semibold ${Math.abs(difference) > 0.01 ? "text-destructive" : "text-success"}`}>
                      PKR {difference}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={resetForm}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={
                    !formData.sales_invoice_id ||
                    formData.installments.some((installment) => Number(installment.amount) <= 0) ||
                    Math.abs(difference) > 0.01
                  }
                >
                  Create Plan
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Aging Report & Overdue Alerts */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500" />
              Overdue Installments
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {plans.reduce((total, plan) =>
                total + plan.installments.filter(installment => getInstallmentStatus(installment) === 'overdue').length, 0
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              PKR {(() => {
                if (!Array.isArray(plans)) return '0.00';
                try {
                  const amount = plans.reduce((total, plan) => {
                    if (!plan.installments || !Array.isArray(plan.installments)) return total;
                    const overdueAmount = plan.installments
                      .filter(installment => getInstallmentStatus(installment) === 'overdue')
                      .reduce((sum, installment) => sum + (Number(installment.balance_due) || 0), 0);
                    return total + overdueAmount;
                  }, 0);
                  return Number(amount).toFixed(2);
                } catch (error) {
                  console.error('Error calculating overdue amount:', error);
                  return '0.00';
                }
              })()} outstanding
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4 text-yellow-500" />
              Due This Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {plans.reduce((total, plan) =>
                total + plan.installments.filter(installment => getInstallmentStatus(installment) === 'due_soon').length, 0
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              PKR {(() => {
                if (!Array.isArray(plans)) return '0.00';
                try {
                  const amount = plans.reduce((total, plan) => {
                    if (!plan.installments || !Array.isArray(plan.installments)) return total;
                    const dueSoonAmount = plan.installments
                      .filter(installment => getInstallmentStatus(installment) === 'due_soon')
                      .reduce((sum, installment) => sum + (Number(installment.balance_due) || 0), 0);
                    return total + dueSoonAmount;
                  }, 0);
                  return Number(amount).toFixed(2);
                } catch (error) {
                  console.error('Error calculating due soon amount:', error);
                  return '0.00';
                }
              })()} due soon
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-green-500" />
              Total Outstanding
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              PKR {(() => {
                if (!Array.isArray(plans)) return '0.00';
                try {
                  const amount = plans.reduce((sum, plan) => {
                    if (!plan.installments || !Array.isArray(plan.installments)) return sum;
                    const paid = plan.installments.reduce((acc, installment) => acc + (Number(installment.amount_paid) || 0), 0);
                    const outstanding = (Number(plan.total_amount) || 0) - paid;
                    return sum + Math.max(0, outstanding); // Ensure non-negative
                  }, 0);
                  return Number(amount).toFixed(2);
                } catch (error) {
                  console.error('Error calculating total outstanding:', error);
                  return '0.00';
                }
              })()}
            </div>
            <p className="text-xs text-muted-foreground">
              Across {plans.length} active plans
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Overdue Installments Alert */}
      {plans.some(plan =>
        plan.installments.some(installment => getInstallmentStatus(installment) === 'overdue')
      ) && (
          <Alert className="border-red-200 bg-red-50">
            <AlertTriangle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">
              <strong>Overdue Installments:</strong> Some installments are past their due date.
              Review the installment plans below and consider sending reminders to customers.
            </AlertDescription>
          </Alert>
        )}

      {/* Upcoming Payments Reminder */}
      {plans.some(plan =>
        plan.installments.some(installment => getInstallmentStatus(installment) === 'due_soon')
      ) && (
          <Alert className="border-yellow-200 bg-yellow-50">
            <Clock className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              <strong>Upcoming Payments:</strong> Some installments are due within the next 7 days.
              Consider preparing reminders for these customers.
            </AlertDescription>
          </Alert>
        )}

      {/* Aging Report */}
      <Card id="aging-report">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Installment Aging Report
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Breakdown of outstanding installments by age
          </p>
        </CardHeader>
        <CardContent>
          {(() => {
            const agingBuckets = {
              current: { count: 0, amount: 0, color: 'text-green-600' },
              '1-30': { count: 0, amount: 0, color: 'text-yellow-600' },
              '31-60': { count: 0, amount: 0, color: 'text-orange-600' },
              '61-90': { count: 0, amount: 0, color: 'text-red-600' },
              '90+': { count: 0, amount: 0, color: 'text-red-800' },
            };

            plans.forEach(plan => {
              plan.installments.forEach(installment => {
                if (installment.status === 'paid' || installment.balance_due <= 0) return;

                const daysOverdue = getDaysOverdue(installment);

                if (daysOverdue <= 0) {
                  agingBuckets.current.count++;
                  agingBuckets.current.amount += installment.balance_due;
                } else if (daysOverdue <= 30) {
                  agingBuckets['1-30'].count++;
                  agingBuckets['1-30'].amount += installment.balance_due;
                } else if (daysOverdue <= 60) {
                  agingBuckets['31-60'].count++;
                  agingBuckets['31-60'].amount += installment.balance_due;
                } else if (daysOverdue <= 90) {
                  agingBuckets['61-90'].count++;
                  agingBuckets['61-90'].amount += installment.balance_due;
                } else {
                  agingBuckets['90+'].count++;
                  agingBuckets['90+'].amount += installment.balance_due;
                }
              });
            });

            return (
              <div className="grid gap-4 md:grid-cols-5">
                {Object.entries(agingBuckets).map(([bucket, data]) => (
                  <div key={bucket} className="text-center p-4 border rounded-lg">
                    <div className="text-2xl font-bold mb-1">
                      <span className={data.color}>{data.count}</span>
                    </div>
                    <div className="text-sm text-muted-foreground mb-1">
                      {bucket === 'current' ? 'Current' : `${bucket} days`}
                    </div>
                    <div className={`text-sm font-semibold ${data.color}`}>
                      PKR {(Number(data.amount) || 0).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Active Installment Plans</CardTitle>
          <div className="flex flex-col text-sm text-muted-foreground">
            <span>Total plans: {plans.length}</span>
            <span>
              Outstanding: PKR{" "}
              {(() => {
                if (!Array.isArray(plans)) return '0.00';
                try {
                  const amount = plans.reduce((sum, plan) => {
                    if (!plan.installments || !Array.isArray(plan.installments)) return sum;
                    const paid = plan.installments.reduce((acc, installment) => acc + (Number(installment.amount_paid) || 0), 0);
                    const outstanding = (Number(plan.total_amount) || 0) - paid;
                    return sum + Math.max(0, outstanding);
                  }, 0);
                  return Number(amount).toFixed(2);
                } catch (error) {
                  console.error('Error calculating outstanding summary:', error);
                  return '0.00';
                }
              })()}
            </span>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : plans.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground">
              <TrendingUp className="mb-4 h-12 w-12" />
              <p>No installment plans found. Create one to start tracking collections.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {plans.map((plan) => {
                const paid = plan.installments.reduce((sum, installment) => sum + (Number(installment.amount_paid) || 0), 0);
                const remaining = (Number(plan.total_amount) || 0) - paid;

                return (
                  <Card key={plan.id} className="border border-border/50">
                    <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                      <div>
                        <CardTitle className="text-base">
                          {plan.sales_invoice?.invoice_number} • {plan.sales_invoice?.customer?.name || "Customer"}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground">
                          {plan.name || "Untitled plan"} • Created {format(new Date(plan.created_at), "PP")}
                        </p>
                      </div>
                      {renderStatusBadge(plan.status)}
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid gap-4 md:grid-cols-4 text-sm">
                        <div>
                          <p className="text-muted-foreground">Total Amount</p>
                          <p className="font-semibold">PKR {plan.total_amount}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Paid</p>
                          <p className="font-semibold">PKR {paid}</p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Remaining</p>
                          <p className={`font-semibold ${remaining > 0 ? "text-orange-600" : "text-green-600"}`}>
                            PKR {remaining}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Installments</p>
                          <p className="font-semibold">
                            {plan.installments.filter((installment) => installment.status === "paid").length}/
                            {plan.number_of_installments}
                          </p>
                        </div>
                      </div>

                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>#</TableHead>
                            <TableHead>Due Date</TableHead>
                            <TableHead>Amount</TableHead>
                            <TableHead>Paid</TableHead>
                            <TableHead>Balance</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Payments</TableHead>
                            <TableHead>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {plan.installments.map((installment) => (
                            <TableRow key={installment.id}>
                              <TableCell>{installment.sequence}</TableCell>
                              <TableCell>
                                {installment.due_date ? format(new Date(installment.due_date), "PP") : "Not set"}
                              </TableCell>
                              <TableCell>PKR {installment.amount}</TableCell>
                              <TableCell>PKR {installment.amount_paid}</TableCell>
                              <TableCell>PKR {installment.balance_due}</TableCell>
                              <TableCell>{renderStatusBadge(installment.status, installment)}</TableCell>
                              <TableCell>
                                {installment.payment_allocations && installment.payment_allocations.length > 0 ? (
                                  <div className="space-y-1 text-xs">
                                    {installment.payment_allocations.map((allocation) => (
                                      <div key={allocation.id} className="flex flex-col gap-0.5 p-2 bg-muted rounded border">
                                        <div className="flex items-center justify-between">
                                          <div className="font-medium text-blue-600 cursor-pointer hover:underline"
                                            onClick={() => {
                                              // Open payment details
                                              setSelectedPaymentId(allocation.payment.id);
                                              setReceiptModalOpen(true);
                                            }}>
                                            {allocation.payment.payment_reference}
                                          </div>
                                          <Badge variant="outline" className="text-xs">
                                            PKR {allocation.amount}
                                          </Badge>
                                        </div>
                                        <div className="text-muted-foreground">
                                          {format(new Date(allocation.payment.paid_at), "MMM dd, yyyy")}
                                        </div>
                                        <div className="text-muted-foreground">
                                          {allocation.payment.payment_method?.name || 'N/A'}
                                        </div>
                                      </div>
                                    ))}
                                    {(installment.amount_paid || 0) > (installment.amount || 0) && (
                                      <div className="text-xs text-orange-600 font-medium">
                                        ⚠️ Overpaid by PKR {((installment.amount_paid || 0) - (installment.amount || 0)).toFixed(2)}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-muted-foreground text-xs">No payments</span>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  {installment.status !== "paid" && installment.status !== "completed" && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => {
                                        setSelectedInstallment({
                                          id: installment.id,
                                          amount: installment.amount,
                                          balance_due: installment.balance_due,
                                          plan_id: plan.id,
                                          customer_name: plan.sales_invoice?.customer?.name || "Unknown",
                                          customer_id: plan.sales_invoice?.customer?.id,
                                        });
                                        setPaymentModalOpen(true);
                                      }}
                                    >
                                      <DollarSign className="w-3 h-3 mr-1" />
                                      Pay Now
                                    </Button>
                                  )}
                                  {installment.amount_paid > 0 && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={async () => {
                                        try {
                                          const params = new URLSearchParams({
                                            allocatable_id: installment.id,
                                            allocatable_type: "App\\Models\\Installment",
                                          });
                                          const response = await apiClient.get<{ data: any[] }>(`/payments?${params.toString()}`);

                                          const payments = response.data || [];
                                          if (payments.length > 0) {
                                            setSelectedPaymentId(payments[0].id);
                                            setReceiptModalOpen(true);
                                          } else {
                                            toast({
                                              title: "No receipt found",
                                              description: "No payment record found for this installment.",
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
                                      <TrendingUp className="w-3 h-3 mr-1" />
                                      Receipt
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {selectedInstallment && (
        <PaymentModal
          open={paymentModalOpen}
          onClose={() => {
            setPaymentModalOpen(false);
            setSelectedInstallment(null);
          }}
          onSuccess={() => {
            fetchPlans();
            fetchInvoices();
          }}
          entityType="installment"
          entityId={selectedInstallment.id}
          dueAmount={selectedInstallment.balance_due}
          totalAmount={selectedInstallment.amount}
          recipientName={selectedInstallment.customer_name}
          customerId={selectedInstallment.customer_id}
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

export default Installments;

