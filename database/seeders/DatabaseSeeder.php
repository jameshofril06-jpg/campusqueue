<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\User;
use App\Models\ServiceType;
use App\Models\GraceRule;
use App\Models\CashierSession;
use App\Models\Student;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Admin and Cashier users
        User::firstOrCreate(
            ['id' => 1],
            ['name' => 'Cashier Maria', 'email' => 'maria@campusq.local', 'password' => bcrypt('password')]
        );
        User::firstOrCreate(
            ['id' => 2],
            ['name' => 'Cashier James', 'email' => 'james@campusq.local', 'password' => bcrypt('password')]
        );
        User::firstOrCreate(
            ['id' => 3],
            ['name' => 'Supervisor Admin', 'email' => 'admin@campusq.local', 'password' => bcrypt('password')]
        );

        // Service Types
        $services = [
            ['service_id' => 1, 'name' => 'Tuition Payment', 'avg_service_time' => 3],
            ['service_id' => 2, 'name' => 'Enrollment Fee', 'avg_service_time' => 3],
            ['service_id' => 3, 'name' => 'Clearance / Sign-off', 'avg_service_time' => 2],
            ['service_id' => 4, 'name' => 'Scholarship / Discount', 'avg_service_time' => 4],
            ['service_id' => 5, 'name' => 'Refund Processing', 'avg_service_time' => 5],
            ['service_id' => 6, 'name' => 'Other Cashier Transaction', 'avg_service_time' => 3],
        ];
        foreach ($services as $s) {
            ServiceType::firstOrCreate(['service_id' => $s['service_id']], $s);
        }

        // Grace rule
        GraceRule::firstOrCreate(
            ['rule_id' => 1],
            ['grace_duration_minutes' => 10, 'bump_back_positions' => 5]
        );

        // Cashier sessions for both windows
        CashierSession::firstOrCreate(
            ['session_id' => 1],
            ['window_no' => 1, 'scanner_id' => 'SCANNER-001', 'cashier_id' => 1, 'is_offline_mode' => false]
        );
        CashierSession::firstOrCreate(
            ['session_id' => 2],
            ['window_no' => 2, 'scanner_id' => 'SCANNER-002', 'cashier_id' => 2, 'is_offline_mode' => false]
        );

        // Sample students for demo
        $students = [
            ['student_id' => '2024-00123', 'name' => 'Juan Dela Cruz', 'mobile_number' => '09171234567'],
            ['student_id' => '2024-00124', 'name' => 'Maria Santos', 'mobile_number' => '09181234567'],
            ['student_id' => '2024-00125', 'name' => 'Pedro Reyes', 'mobile_number' => '09191234567'],
            ['student_id' => '2024-00126', 'name' => 'Ana Lopez', 'mobile_number' => '09201234567'],
        ];
        foreach ($students as $st) {
            Student::firstOrCreate(['student_id' => $st['student_id']], $st);
        }
    }
}