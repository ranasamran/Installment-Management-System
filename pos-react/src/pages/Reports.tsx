import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TrendingUp, Package, Users, Building2, DollarSign, Download } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  exportInventoryReport,
  exportSupplierReport,
  exportCustomerReport,
} from "@/utils/csvExporter";
import { apiClient } from "@/lib/apiClient";

interface InventoryReport {
  product_title: string;
  total_quantity: number;
  total_value: number;
  batches_count: number;
}

interface SupplierReport {
  supplier_name: string;
  total_orders: number;
  total_spent: number;
  pending_orders: number;
}

interface CustomerReport {
  customer_name: string;
  total_invoices: number;
  total_sales: number;
  total_profit: number;
  pending_amount: number;
}

interface ProfitLoss {
  total_revenue: number;
  total_cost: number;
  total_profit: number;
  margin_percentage: number;
}

const Reports = () => {
  const [inventoryReport, setInventoryReport] = useState<InventoryReport[]>([]);
  const [supplierReport, setSupplierReport] = useState<SupplierReport[]>([]);
  const [customerReport, setCustomerReport] = useState<CustomerReport[]>([]);
  const [profitLoss, setProfitLoss] = useState<ProfitLoss | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      await Promise.all([
        fetchInventoryReport(),
        fetchSupplierReport(),
        fetchCustomerReport(),
        fetchProfitLoss(),
      ]);
    } catch (error) {
      console.error("Error fetching reports:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchInventoryReport = async () => {
    const data = await apiClient.get<InventoryReport[]>("/reports/inventory");
    setInventoryReport(data);
  };

  const fetchSupplierReport = async () => {
    const data = await apiClient.get<SupplierReport[]>("/reports/suppliers");
    setSupplierReport(data);
  };

  const fetchCustomerReport = async () => {
    const data = await apiClient.get<CustomerReport[]>("/reports/customers");
    setCustomerReport(data);
  };

  const fetchProfitLoss = async () => {
    const data = await apiClient.get<ProfitLoss>("/reports/profit-loss");
    setProfitLoss(data);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reports & Analytics</h1>
        <p className="text-muted-foreground">Comprehensive reports and business insights</p>
      </div>

      {profitLoss && (
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">PKR {profitLoss.total_revenue}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Cost</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">PKR {profitLoss.total_cost}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Profit</CardTitle>
              <TrendingUp className="h-4 w-4 text-success" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-success">
                PKR {profitLoss.total_profit}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Profit Margin</CardTitle>
              <TrendingUp className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">
                {profitLoss.margin_percentage.toFixed(1)}%
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="inventory" className="space-y-4">
        <TabsList>
          <TabsTrigger value="inventory">
            <Package className="h-4 w-4 mr-2" />
            Inventory
          </TabsTrigger>
          <TabsTrigger value="suppliers">
            <Users className="h-4 w-4 mr-2" />
            Suppliers
          </TabsTrigger>
          <TabsTrigger value="customers">
            <Building2 className="h-4 w-4 mr-2" />
            Customers
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inventory">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Inventory Valuation Report</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportInventoryReport(inventoryReport)}
                disabled={inventoryReport.length === 0}
              >
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : inventoryReport.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No inventory data available</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Total Quantity</TableHead>
                      <TableHead>Batches</TableHead>
                      <TableHead>Total Value</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inventoryReport.map((item, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium">{item.product_title}</TableCell>
                        <TableCell>{item.total_quantity}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.batches_count}</Badge>
                        </TableCell>
                        <TableCell>PKR {item.total_value}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-bold">
                      <TableCell colSpan={3}>Total Inventory Value</TableCell>
                      <TableCell>
                        PKR{" "}
                        {inventoryReport
                          .reduce((sum, item) => sum + item.total_value, 0)
                          }
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="suppliers">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Supplier Performance Report</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportSupplierReport(supplierReport)}
                disabled={supplierReport.length === 0}
              >
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : supplierReport.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No supplier data available</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Total Orders</TableHead>
                      <TableHead>Pending Orders</TableHead>
                      <TableHead>Total Spent</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {supplierReport.map((item, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium">{item.supplier_name}</TableCell>
                        <TableCell>{item.total_orders}</TableCell>
                        <TableCell>
                          {item.pending_orders > 0 ? (
                            <Badge variant="outline">{item.pending_orders}</Badge>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                        <TableCell>PKR {item.total_spent}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-bold">
                      <TableCell colSpan={3}>Total Procurement Spend</TableCell>
                      <TableCell>
                        PKR{" "}
                        {supplierReport.reduce((sum, item) => sum + item.total_spent, 0)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="customers">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Campus Sales Report</CardTitle>
              <Button
                variant="outline"
                size="sm"
                onClick={() => exportCustomerReport(customerReport)}
                disabled={customerReport.length === 0}
              >
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : customerReport.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No customer data available</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Campus</TableHead>
                      <TableHead>Invoices</TableHead>
                      <TableHead>Total Sales</TableHead>
                      <TableHead>Total Profit</TableHead>
                      <TableHead>Pending Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customerReport.map((item, index) => (
                      <TableRow key={index}>
                        <TableCell className="font-medium">{item.customer_name}</TableCell>
                        <TableCell>{item.total_invoices}</TableCell>
                        <TableCell>PKR {item.total_sales}</TableCell>
                        <TableCell className="text-success">
                          PKR {item.total_profit}
                        </TableCell>
                        <TableCell>
                          {item.pending_amount > 0 ? (
                            <span className="text-warning">
                              PKR {item.pending_amount}
                            </span>
                          ) : (
                            "-"
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-bold">
                      <TableCell colSpan={2}>Totals</TableCell>
                      <TableCell>
                        PKR {customerReport.reduce((sum, item) => sum + item.total_sales, 0)}
                      </TableCell>
                      <TableCell className="text-success">
                        PKR{" "}
                        {customerReport.reduce((sum, item) => sum + item.total_profit, 0)}
                      </TableCell>
                      <TableCell className="text-warning">
                        PKR{" "}
                        {customerReport.reduce((sum, item) => sum + item.pending_amount, 0)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Reports;
