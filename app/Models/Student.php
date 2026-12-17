<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Student extends Model
{
    protected $primaryKey = 'student_id';
    public $incrementing = false;
    protected $keyType = 'string';

    protected $fillable = [
        'student_id',
        'name',
        'mobile_number',
        'push_subscription',
    ];

    protected $casts = [
        'push_subscription' => 'array',
    ];

    public function tickets()
    {
        return $this->hasMany(Ticket::class, 'student_id', 'student_id');
    }
}