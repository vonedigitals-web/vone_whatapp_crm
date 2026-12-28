<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AssignmentRule extends Model
{
    use HasFactory;

    protected $table = 'assignment_rules';

    protected $fillable = [
        'tenant_id',
        'strategy',
        'is_active',
        'last_assigned_agent_id',
    ];

    protected $casts = [
        'is_active' => 'boolean',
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

    public function lastAssignedAgent(): BelongsTo
    {
        return $this->belongsTo(User::class, 'last_assigned_agent_id');
    }
}
