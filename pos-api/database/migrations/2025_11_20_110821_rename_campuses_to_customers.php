<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('campuses')) {
            Schema::rename('campuses', 'customers');
        }

        Schema::table('sales_invoices', function (Blueprint $table): void {
            if (Schema::hasColumn('sales_invoices', 'campus_id')) {
                $table->dropConstrainedForeignId('campus_id');
            }

            if (! $this->foreignKeyExists('sales_invoices', 'sales_invoices_customer_id_foreign')) {
                $table->foreign('customer_id')
                    ->references('id')
                    ->on('customers')
                    ->nullOnDelete();
            }
        });

        Schema::table('installment_plans', function (Blueprint $table): void {
            if (! Schema::hasColumn('installment_plans', 'customer_id')) {
                $table->foreignUuid('customer_id')->nullable()->after('sales_invoice_id')->constrained('customers')->cascadeOnDelete();
            }
        });

        if (Schema::hasColumn('installment_plans', 'campus_id')) {
            DB::table('installment_plans')->update([
                'customer_id' => DB::raw('campus_id'),
            ]);

            Schema::table('installment_plans', function (Blueprint $table): void {
                $table->dropForeign(['campus_id']);
                $table->dropColumn('campus_id');
            });
        }

        Schema::table('installment_plans', function (Blueprint $table): void {
            if (! $this->foreignKeyExists('installment_plans', 'installment_plans_customer_id_foreign')) {
                $table->foreign('customer_id')
                    ->references('id')
                    ->on('customers')
                    ->cascadeOnDelete();
            }
        });

        Schema::table('payments', function (Blueprint $table): void {
            if (! Schema::hasColumn('payments', 'customer_id')) {
                $table->foreignUuid('customer_id')->nullable()->after('payment_reference')->constrained('customers')->nullOnDelete();
            }
        });

        if (Schema::hasColumn('payments', 'campus_id')) {
            DB::table('payments')->update([
                'customer_id' => DB::raw('campus_id'),
            ]);

            Schema::table('payments', function (Blueprint $table): void {
                $table->dropForeign(['campus_id']);
                $table->dropColumn('campus_id');
            });
        }

        Schema::table('payments', function (Blueprint $table): void {
            if (! $this->foreignKeyExists('payments', 'payments_customer_id_foreign')) {
                $table->foreign('customer_id')
                    ->references('id')
                    ->on('customers')
                    ->nullOnDelete();
            }
        });
    }

    protected function foreignKeyExists(string $table, string $name): bool
    {
        $result = DB::select(
            "SELECT COUNT(*) as count FROM information_schema.TABLE_CONSTRAINTS 
            WHERE CONSTRAINT_SCHEMA = DATABASE() 
            AND TABLE_NAME = ? 
            AND CONSTRAINT_NAME = ? 
            AND CONSTRAINT_TYPE = 'FOREIGN KEY'",
            [$table, $name]
        );

        return $result[0]->count > 0;
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table): void {
            if (! Schema::hasColumn('payments', 'campus_id')) {
                $table->foreignUuid('campus_id')->nullable()->after('payment_reference')->constrained('customers')->nullOnDelete();
            }
        });

        DB::table('payments')->update([
            'campus_id' => DB::raw('customer_id'),
        ]);

        Schema::table('payments', function (Blueprint $table): void {
            $table->dropForeign(['customer_id']);
            $table->dropColumn('customer_id');
        });

        Schema::table('installment_plans', function (Blueprint $table): void {
            if (! Schema::hasColumn('installment_plans', 'campus_id')) {
                $table->foreignUuid('campus_id')->nullable()->after('sales_invoice_id')->constrained('customers')->cascadeOnDelete();
            }
        });

        DB::table('installment_plans')->update([
            'campus_id' => DB::raw('customer_id'),
        ]);

        Schema::table('installment_plans', function (Blueprint $table): void {
            $table->dropForeign(['customer_id']);
            $table->dropColumn('customer_id');
        });

        Schema::table('sales_invoices', function (Blueprint $table): void {
            $table->dropForeign(['customer_id']);

            if (! Schema::hasColumn('sales_invoices', 'campus_id')) {
                $table->foreignUuid('campus_id')->nullable()->after('invoice_number')->constrained('customers')->nullOnDelete();
            }
        });

        DB::table('sales_invoices')->update([
            'campus_id' => DB::raw('customer_id'),
        ]);

        Schema::table('sales_invoices', function (Blueprint $table): void {
            $table->dropForeign(['campus_id']);
        });

        if (Schema::hasTable('customers')) {
            Schema::rename('customers', 'campuses');
        }
    }
};
