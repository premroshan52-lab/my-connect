<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('myconnect:send-followup-reminders')->everyFiveMinutes();
Schedule::command('myconnect:expire-stale-presence')->everyMinute();
Schedule::command('myconnect:reconcile-stale-calls')->everyMinute();
Schedule::command('myconnect:expire-recordings')->daily();
Schedule::command('horizon:snapshot')->everyFiveMinutes();
