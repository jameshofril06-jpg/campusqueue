<?php

use App\Http\Controllers\ProfileController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('Welcome', [
        'canLogin' => Route::has('login'),
        'canRegister' => Route::has('register'),
        'laravelVersion' => Application::VERSION,
        'phpVersion' => PHP_VERSION,
    ]);
});

// CampusQ routes
Route::get('/student/queue', function () {
    return Inertia::render('StudentQueue');
})->name('student.queue');

Route::get('/cashier', function () {
    return Inertia::render('CashierHome');
})->name('cashier.home');

Route::get('/cashier/window/{window}', function ($window) {
    return Inertia::render('CashierDashboard', ['windowNo' => (int) $window]);
})->name('cashier.window');

Route::get('/kiosk', function () {
    return Inertia::render('KioskDisplay');
})->name('kiosk');

Route::get('/admin/dashboard', function () {
    return Inertia::render('AdminDashboard');
})->name('admin.dashboard');

Route::get('/dashboard', function () {
    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';