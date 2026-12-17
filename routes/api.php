<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\QueueController;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

Route::post('/tickets', [QueueController::class, 'issueTicket']);
Route::post('/tickets/call-next', [QueueController::class, 'callNextTicket']);
Route::post('/tickets/{ticketId}/start-grace', [QueueController::class, 'startGrace']);
Route::post('/tickets/{ticketId}/cancel', [QueueController::class, 'cancelTicket']);
Route::get('/queue/status', [QueueController::class, 'getQueueStatus']);

Route::post('/tickets/verify-qr', [QueueController::class, 'verifyQr']);
Route::post('/tickets/{ticketId}/complete', [QueueController::class, 'completeTicket']);
Route::get('/students/{studentId}/history', [QueueController::class, 'getStudentHistory']);


Route::get('/grace-rule', [QueueController::class, 'getGraceRule']);
Route::post('/grace-rule', [QueueController::class, 'updateGraceRule']);

Route::get('/queue/counts', [QueueController::class, 'getDashboardCounts']);