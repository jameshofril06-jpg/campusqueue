<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QueueEvent extends Model
{
    protected $primaryKey = 'event_id';
    public $timestamps = false;

    protected $fillable = [
        'ticket_id',
        'from_state',
        'to_state',
        'actor_id',
        'timestamp',
        'reason',
    ];

    protected $casts = [
        'timestamp' => 'datetime',
    ];

    public function ticket()
    {
        return $this->belongsTo(Ticket::class, 'ticket_id', 'ticket_id');
    }
}