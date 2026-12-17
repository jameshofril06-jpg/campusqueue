<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GraceRule extends Model
{
    protected $primaryKey = 'rule_id';

    protected $fillable = [
        'grace_duration_minutes',
        'bump_back_positions',
    ];
}