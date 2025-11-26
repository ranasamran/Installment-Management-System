<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->decimal('sell_price', 12, 2)->default(0)->after('reorder_level');
        });

        Schema::table('batches', function (Blueprint $table) {
            $table->decimal('sell_price', 12, 2)->nullable()->after('cost_price');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('batches', function (Blueprint $table) {
            $table->dropColumn('sell_price');
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropColumn('sell_price');
        });
    }
};
