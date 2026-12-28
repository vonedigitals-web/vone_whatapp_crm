<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PhoneNumber extends Model
{
    use HasFactory;

    protected $table = 'phone_numbers';

    protected $fillable = [
        'tenant_id',
        'waba_id',
        'phone_number_id',
        'display_phone_number',
        'verified_name',
        'status',
        'webhook_url',
        'webhook_verify_token',
        'quality_rating',
        'is_primary',
        'profile_picture_url',
        'profile_picture_updates_count',
        'new_display_name',
        'new_name_status',
        'about_text',
        'description',
    ];

    protected $casts = [
        'is_primary' => 'boolean',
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

    public function waba(): BelongsTo
    {
        return $this->belongsTo(WABA::class, 'waba_id');
    }

    public function conversations(): HasMany
    {
        return $this->hasMany(Conversation::class);
    }
}
