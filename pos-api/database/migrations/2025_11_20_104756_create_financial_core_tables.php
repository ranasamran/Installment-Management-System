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
        Schema::create('payment_methods', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('name')->unique();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('accounts', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('code')->nullable()->unique();
            $table->string('name');
            $table->enum('type', ['asset', 'liability', 'equity', 'income', 'expense'])->index();
            $table->foreignUuid('parent_id')->nullable()->constrained('accounts')->nullOnDelete();
            $table->boolean('is_reconcilable')->default(false);
            $table->boolean('is_active')->default(true);
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('payments', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('payment_reference')->nullable()->unique();
            $table->foreignUuid('campus_id')->nullable()->constrained('campuses')->nullOnDelete();
            $table->foreignUuid('supplier_id')->nullable()->constrained('suppliers')->nullOnDelete();
            $table->foreignUuid('payment_method_id')->nullable()->constrained('payment_methods')->nullOnDelete();
            $table->decimal('amount', 12, 2);
            $table->decimal('unallocated_amount', 12, 2)->default(0);
            $table->string('currency', 12)->nullable();
            $table->dateTime('paid_at')->nullable();
            $table->enum('direction', ['incoming', 'outgoing'])->default('incoming');
            $table->enum('status', ['pending', 'completed', 'failed', 'refunded', 'cancelled'])->default('pending');
            $table->text('notes')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();
            $table->index(['campus_id', 'paid_at']);
            $table->index(['supplier_id', 'paid_at']);
        });

        Schema::create('installment_plans', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('sales_invoice_id')->constrained('sales_invoices')->cascadeOnDelete();
            $table->foreignUuid('campus_id')->constrained('campuses')->cascadeOnDelete();
            $table->string('name')->nullable();
            $table->decimal('total_amount', 12, 2);
            $table->unsignedInteger('number_of_installments')->default(0);
            $table->enum('status', ['active', 'completed', 'cancelled'])->default('active');
            $table->timestamps();
        });

        Schema::create('installments', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('installment_plan_id')->constrained('installment_plans')->cascadeOnDelete();
            $table->unsignedInteger('sequence');
            $table->date('due_date')->nullable();
            $table->decimal('amount', 12, 2);
            $table->decimal('amount_paid', 12, 2)->default(0);
            $table->decimal('balance_due', 12, 2)->default(0);
            $table->enum('status', ['pending', 'partial', 'paid', 'overdue', 'cancelled'])->default('pending');
            $table->dateTime('paid_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->unique(['installment_plan_id', 'sequence']);
            $table->index(['due_date', 'status']);
        });

        Schema::create('journal_entries', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('reference_type')->nullable();
            $table->uuid('reference_id')->nullable();
            $table->date('entry_date');
            $table->string('description')->nullable();
            $table->decimal('total_debit', 14, 2)->default(0);
            $table->decimal('total_credit', 14, 2)->default(0);
            $table->enum('status', ['draft', 'posted', 'reversed'])->default('posted');
            $table->timestamps();
            $table->index(['reference_type', 'reference_id']);
        });

        Schema::create('journal_items', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('journal_entry_id')->constrained('journal_entries')->cascadeOnDelete();
            $table->foreignUuid('account_id')->constrained('accounts')->cascadeOnDelete();
            $table->decimal('debit', 14, 2)->default(0);
            $table->decimal('credit', 14, 2)->default(0);
            $table->text('description')->nullable();
            $table->timestamps();
            $table->index(['account_id']);
        });

        Schema::create('payment_allocations', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->foreignUuid('payment_id')->constrained('payments')->cascadeOnDelete();
            $table->uuidMorphs('allocatable');
            $table->decimal('amount', 12, 2);
            $table->text('notes')->nullable();
            $table->timestamps();

        });

        Schema::table('sales_invoices', function (Blueprint $table): void {
            if (! Schema::hasColumn('sales_invoices', 'customer_id')) {
                $table->foreignUuid('customer_id')->nullable()->after('campus_id')->constrained('campuses')->nullOnDelete();
            }

            if (! Schema::hasColumn('sales_invoices', 'due_date')) {
                $table->date('due_date')->nullable()->after('invoice_date');
            }

            if (! Schema::hasColumn('sales_invoices', 'balance_due')) {
                $table->decimal('balance_due', 12, 2)->default(0)->after('amount_paid');
            }

            if (! Schema::hasColumn('sales_invoices', 'invoice_status')) {
                $table->string('invoice_status')->default('pending')->after('balance_due');
            }
        });

        Schema::table('purchase_orders', function (Blueprint $table): void {
            if (! Schema::hasColumn('purchase_orders', 'due_date')) {
                $table->date('due_date')->nullable()->after('expected_delivery');
            }

            if (! Schema::hasColumn('purchase_orders', 'amount_paid')) {
                $table->decimal('amount_paid', 12, 2)->default(0)->after('total_amount');
            }

            if (! Schema::hasColumn('purchase_orders', 'balance_due')) {
                $table->decimal('balance_due', 12, 2)->default(0)->after('amount_paid');
            }

            if (! Schema::hasColumn('purchase_orders', 'payment_status')) {
                $table->string('payment_status')->default('pending')->after('balance_due');
            }
        });

        DB::table('sales_invoices')->update([
            'customer_id' => DB::raw('campus_id'),
            'balance_due' => DB::raw('CASE WHEN total_amount > amount_paid THEN total_amount - amount_paid ELSE 0 END'),
            'invoice_status' => DB::raw(
                "CASE WHEN amount_paid >= total_amount THEN 'paid' WHEN amount_paid > 0 THEN 'partial' ELSE status END"
            ),
        ]);

        DB::table('purchase_orders')->update([
            'balance_due' => DB::raw('CASE WHEN total_amount > amount_paid THEN total_amount - amount_paid ELSE 0 END'),
            'payment_status' => DB::raw(
                "CASE WHEN amount_paid >= total_amount THEN 'paid' WHEN amount_paid > 0 THEN 'partial' ELSE 'pending' END"
            ),
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('purchase_orders', function (Blueprint $table): void {
            if (Schema::hasColumn('purchase_orders', 'payment_status')) {
                $table->dropColumn('payment_status');
            }

            if (Schema::hasColumn('purchase_orders', 'balance_due')) {
                $table->dropColumn('balance_due');
            }

            if (Schema::hasColumn('purchase_orders', 'amount_paid')) {
                $table->dropColumn('amount_paid');
            }

            if (Schema::hasColumn('purchase_orders', 'due_date')) {
                $table->dropColumn('due_date');
            }
        });

        Schema::table('sales_invoices', function (Blueprint $table): void {
            if (Schema::hasColumn('sales_invoices', 'invoice_status')) {
                $table->dropColumn('invoice_status');
            }

            if (Schema::hasColumn('sales_invoices', 'balance_due')) {
                $table->dropColumn('balance_due');
            }

            if (Schema::hasColumn('sales_invoices', 'due_date')) {
                $table->dropColumn('due_date');
            }

            if (Schema::hasColumn('sales_invoices', 'customer_id')) {
                $table->dropConstrainedForeignId('customer_id');
            }
        });

        Schema::dropIfExists('payment_allocations');
        Schema::dropIfExists('journal_items');
        Schema::dropIfExists('journal_entries');
        Schema::dropIfExists('installments');
        Schema::dropIfExists('installment_plans');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('accounts');
        Schema::dropIfExists('payment_methods');
    }
};
