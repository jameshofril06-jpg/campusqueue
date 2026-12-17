<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ServiceType extends Model
{
    protected $primaryKey = 'service_id';

    protected $fillable = ['name', 'avg_service_time'];

    public function tickets()
    {
        return $this->hasMany(Ticket::class, 'service_type_id', 'service_id');
    }
}