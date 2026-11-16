<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tabel inti Suspend-cy Studio Ops (versi Laravel + MySQL).
 * Konsep sama dengan prototipe: klien, anggota tim, Agen AI per peran,
 * tugas berstatus alur kerja ala Trello, agenda kalender, strategi, slot konten, invoice.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('team_members', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('role', 20);                 // kode peran utama: ae, pm, cd, sms, cw, gd, 3d, ph, vg, ve, ads, web, cm, data
            $t->json('extra_roles')->nullable();     // peran tambahan
            $t->unsignedSmallInteger('capacity')->default(8);
            $t->string('status', 20)->default('available'); // available | busy | leave
            $t->string('color', 20)->default('#6FA8DC');
            $t->string('email')->nullable();
            $t->boolean('is_sample')->default(false);
            $t->timestamps();
        });

        Schema::table('users', function (Blueprint $t) {
            $t->string('role', 20)->default('tim')->after('email');   // owner | tim
            $t->foreignId('team_member_id')->nullable()->after('role')->constrained('team_members')->nullOnDelete();
        });

        Schema::create('agents', function (Blueprint $t) {
            $t->id();
            $t->string('key', 20)->unique();         // intake, strategy, copy, design, video, mock3d, publish, finance, pm
            $t->string('name');
            $t->string('role_label');
            $t->string('short', 4);
            $t->text('description');
            $t->boolean('owner_only')->default(false);
            $t->boolean('active')->default(true);
            $t->unsignedSmallInteger('sort')->default(0);
            $t->timestamps();
        });

        Schema::create('clients', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('service', 20);               // smm, ads, video, brand, 3d, web
            $t->string('status', 20)->default('lead'); // lead | onboarding | active | paused | churn
            $t->unsignedBigInteger('value')->default(0);
            $t->date('start_date')->nullable();
            $t->string('handle')->nullable();
            $t->string('contact')->nullable();
            $t->string('color', 20)->default('#6FA8DC');
            $t->boolean('spec_ready')->default(false); // Creative Spec dari Agen Intake
            $t->text('brand_voice')->nullable();
            $t->boolean('is_sample')->default(false);
            $t->timestamps();
        });

        Schema::create('tasks', function (Blueprint $t) {
            $t->id();
            $t->foreignId('client_id')->nullable()->constrained()->cascadeOnDelete();
            $t->string('title');
            $t->unsignedTinyInteger('step')->nullable();   // 0..15 alur kerja 16 langkah
            $t->unsignedTinyInteger('phase')->nullable();  // 0..4
            $t->string('role', 20)->default('pm');
            // yang mengerjakan: anggota tim ATAU Agen AI
            $t->foreignId('assignee_member_id')->nullable()->constrained('team_members')->nullOnDelete();
            $t->string('assignee_agent', 20)->nullable();
            $t->string('status', 20)->default('todo');     // todo | doing | qc | rev | client | done
            $t->date('due')->nullable();
            $t->date('done_at')->nullable();
            $t->unsignedTinyInteger('revisions')->default(0);
            $t->text('note')->nullable();
            $t->boolean('auto')->default(false);
            $t->timestamps();
        });

        Schema::create('events', function (Blueprint $t) {
            $t->id();
            $t->foreignId('client_id')->nullable()->constrained()->cascadeOnDelete();
            $t->foreignId('task_id')->nullable()->constrained()->nullOnDelete();
            $t->date('date');
            $t->string('title');
            $t->string('kind', 20);                  // meeting | shoot | post | deadline | finance
            $t->timestamps();
        });

        Schema::create('strategies', function (Blueprint $t) {
            $t->id();
            $t->foreignId('client_id')->constrained()->cascadeOnDelete();
            $t->string('period', 7);                 // YYYY-MM
            $t->string('status', 20)->default('draft'); // draft | approved
            $t->json('pillars')->nullable();          // [{name, share}]
            $t->string('engine', 20)->default('rules');
            $t->timestamps();
            $t->unique(['client_id', 'period']);
        });

        Schema::create('content_slots', function (Blueprint $t) {
            $t->id();
            $t->foreignId('client_id')->constrained()->cascadeOnDelete();
            $t->unsignedTinyInteger('idx');
            $t->string('type', 20)->default('feed');  // feed | carousel | reels | ads
            $t->string('pillar')->nullable();
            $t->date('date')->nullable();
            $t->text('caption')->nullable();
            $t->string('copy_status', 20)->default('none');   // none | review | approved | changes
            $t->boolean('designed')->default(false);
            $t->boolean('has_footage')->default(false);
            $t->string('video_status', 20)->nullable();       // review | approved
            $t->string('status', 20)->default('draft');       // draft | review | revise | approved | published
            $t->timestamps();
        });

        Schema::create('invoices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('client_id')->constrained()->cascadeOnDelete();
            $t->string('no');
            $t->string('description');
            $t->unsignedBigInteger('amount');
            $t->date('due_date');
            $t->string('status', 20)->default('unpaid'); // unpaid | paid
            $t->date('paid_at')->nullable();
            $t->timestamps();
        });

        Schema::create('activities', function (Blueprint $t) {
            $t->id();
            $t->foreignId('client_id')->nullable()->constrained()->cascadeOnDelete();
            $t->string('agent_key', 20)->nullable();
            $t->string('text');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activities');
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('content_slots');
        Schema::dropIfExists('strategies');
        Schema::dropIfExists('events');
        Schema::dropIfExists('tasks');
        Schema::dropIfExists('clients');
        Schema::dropIfExists('agents');
        Schema::table('users', function (Blueprint $t) {
            $t->dropConstrainedForeignId('team_member_id');
            $t->dropColumn('role');
        });
        Schema::dropIfExists('team_members');
    }
};
