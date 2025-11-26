<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class JournalEntry extends Model
{
    use HasFactory, HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'reference_type',
        'reference_id',
        'entry_date',
        'description',
        'total_debit',
        'total_credit',
        'status',
    ];

    protected $casts = [
        'entry_date' => 'date',
        'total_debit' => 'decimal:2',
        'total_credit' => 'decimal:2',
    ];

    /**
     * @return MorphTo<Model, JournalEntry>
     */
    public function reference(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * @return HasMany<JournalItem>
     */
    public function items(): HasMany
    {
        return $this->hasMany(JournalItem::class);
    }
}
