<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Account extends Model
{
    use HasFactory, HasUuids;

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = [
        'code',
        'name',
        'type',
        'parent_id',
        'is_reconcilable',
        'is_active',
        'description',
    ];

    protected $casts = [
        'is_reconcilable' => 'boolean',
        'is_active' => 'boolean',
    ];

    /**
     * @return BelongsTo<Account, Account>
     */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    /**
     * @return HasMany<Account>
     */
    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }

    /**
     * @return HasMany<JournalItem>
     */
    public function journalItems(): HasMany
    {
        return $this->hasMany(JournalItem::class);
    }
}
