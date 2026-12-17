<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CashierSession extends Model
{
    protected $primaryKey = 'session_id';

    protected $fillable = [
        'window_no',
        'scanner_id',
        'cashier_id',
        'is_offline_mode',
        'login_time',
        'logout_time',
    ];

    protected $casts = [
        'is_offline_mode' => 'boolean',
        'login_time' => 'datetime',
        'logout_time' => 'datetime',
    ];

    public function tickets()
    {
        return $this->hasMany(Ticket::class, 'session_id', 'session_id');
    }
}