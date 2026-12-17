<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Ticket extends Model
{
    use HasUuids;

    protected $primaryKey = 'ticket_id';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'sequence_no',
        'channel',
        'state',
        'priority_level',
        'grace_expires_at',
        'student_id',
        'service_type_id',
        'session_id',
        'qr_encryption_key',
    ];

    protected $casts = [
        'grace_expires_at' => 'datetime',
    ];

    public function student()
    {
        return $this->belongsTo(Student::class, 'student_id', 'student_id');
    }

    public function serviceType()
    {
        return $this->belongsTo(ServiceType::class, 'service_type_id', 'service_id');
    }

    public function session()
    {
        return $this->belongsTo(CashierSession::class, 'session_id', 'session_id');
    }

    public function events()
    {
        return $this->hasMany(QueueEvent::class, 'ticket_id', 'ticket_id');
    }
}