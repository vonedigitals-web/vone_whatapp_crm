<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FlowRun extends Model
{
    use HasFactory;

    protected $table = 'flow_runs';

    protected $fillable = [
        'flow_id',
        'contact_id',
        'conversation_id',
        'current_node_id',
        'status',
        'collected_data',
        'started_at',
        'completed_at',
    ];

    protected $casts = [
        'collected_data' => 'array',
        'started_at'     => 'datetime',
        'completed_at'   => 'datetime',
    ];

    public function flow(): BelongsTo
    {
        return $this->belongsTo(Flow::class);
    }

    public function contact(): BelongsTo
    {
        return $this->belongsTo(Contact::class);
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }
}
