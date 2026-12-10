<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('myconnect:send-followup-reminders')->everyFiveMinutes();
Schedule::command('myconnect:expire-stale-presence')->everyMinute();
Schedule::command('horizon:snapshot')->everyFiveMinutes();
