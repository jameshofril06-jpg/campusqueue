<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ChatbotLog extends Model
{
    protected $primaryKey = 'log_id';
    public $timestamps = false;

    protected $fillable = [
        'student_id',
        'query',
        'timestamp',
    ];

    protected $casts = [
        'timestamp' => 'datetime',
    ];
}