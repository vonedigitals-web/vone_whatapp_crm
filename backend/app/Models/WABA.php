<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WABA extends Model
{
    use HasFactory;

    protected $table = 'wabas';

    protected $fillable = [
        'tenant_id',
        'waba_id',
        'business_name',
        'status',
        'verification_status',
        'display_name',
        'green_tick_status',
        'quality_rating',
        'tier',
        'credit_balance',
        'currency',
        'payment_method_status',
        'payment_account_id',
        'messaging_limit',
        'token_encrypted',
        'token_expires_at',
    ];

    protected $casts = [
        'token_expires_at' => 'datetime',
        'credit_balance' => 'decimal:2',
        'messaging_limit' => 'integer',
    ];

    protected static function boot(): void
    {
        parent::boot();
        static::addGlobalScope(new TenantScope);
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function phoneNumbers(): HasMany
    {
        return $this->hasMany(PhoneNumber::class, 'waba_id');
    }

    public function templates(): HasMany
    {
        return $this->hasMany(Template::class, 'waba_id');
    }
}
