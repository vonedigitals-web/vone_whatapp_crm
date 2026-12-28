<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AbuseScore extends Model
{
    use HasFactory;

    protected $table = 'abuse_scores';

    protected $fillable = [
        'tenant_id',
        'total_score',
        'signup_risk',
        'usage_anomaly',
        'behavior_risk',
        'status',
        'last_calculated_at',
        'flagged_at',
        'reviewed_by',
        'review_notes',
    ];

    protected $casts = [
        'last_calculated_at' => 'datetime',
        'flagged_at' => 'datetime',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'reviewed_by');
    }
}
