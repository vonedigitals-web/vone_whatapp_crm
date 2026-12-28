<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Template extends Model
{
    use HasFactory;

    protected $table = 'templates';

    protected $fillable = [
        'tenant_id',
        'waba_id',
        'name',
        'language',
        'category',
        'status',
        'rejection_reason',
        'header_type',
        'header_content',
        'body_text',
        'footer_text',
        'buttons',
        'variables',
        'meta_template_id',
        'meta_status',
        'usage_count',
    ];

    protected $casts = [
        'buttons' => 'array',
        'variables' => 'array',
        'usage_count' => 'integer',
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
        return $this->belongsTo(WABA::class);
    }

    public function campaigns(): HasMany
    {
        return $this->hasMany(Campaign::class);
    }
}
