<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Flow extends Model
{
    use HasFactory;

    protected $table = 'flows';

    protected $fillable = [
        'tenant_id',
        'name',
        'description',
        'is_active',
        'trigger_type',
        'trigger_value',
        'trigger_config',
        'flow_data',
        'flow_json',
        'node_count',
        'execution_count',
    ];

    protected $casts = [
        'trigger_config' => 'array',
        'flow_data'      => 'array',
        'flow_json'      => 'array',
        'is_active'      => 'boolean',
        'node_count'     => 'integer',
        'execution_count'=> 'integer',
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

    public function runs(): HasMany
    {
        return $this->hasMany(FlowRun::class);
    }

    public function executions(): HasMany
    {
        return $this->hasMany(FlowExecution::class);
    }

    public function conversations(): HasMany
    {
        return $this->hasMany(Conversation::class);
    }
}
