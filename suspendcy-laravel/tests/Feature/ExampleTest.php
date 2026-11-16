<?php

namespace Tests\Feature;

use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    protected bool $seed = true;

    public function test_guest_is_sent_to_login(): void
    {
        $this->get('/')->assertRedirect('/masuk');
        $this->get('/masuk')->assertOk()->assertSee('Masuk');
    }

    public function test_owner_sees_all_owner_pages(): void
    {
        $owner = User::where('email', 'riko@suspendcy.test')->first();
        foreach (['/', '/tugas', '/kalender', '/klien', '/tim/anggota', '/tim/tugas', '/tim/kalender', '/tim/strategi', '/tim/kpi', '/strategi', '/keuangan', '/pengaturan'] as $u) {
            $this->actingAs($owner)->get($u)->assertOk();
        }
        $this->actingAs($owner)->get('/tugas')->assertSee('To Do List')->assertSee('Approval')->assertSee('AI · Agen Copywriter');
    }

    public function test_task_can_be_given_to_ai_agent_and_moved(): void
    {
        $owner = User::where('email', 'riko@suspendcy.test')->first();
        $t = Task::where('status', 'todo')->first();
        $this->actingAs($owner)->patchJson("/tugas/{$t->id}", ['assignee' => 'ag:design'])->assertJson(['ok' => true, 'ai' => true, 'who' => 'Agen Desain Grafis']);
        $this->actingAs($owner)->patchJson("/tugas/{$t->id}", ['status' => 'doing'])->assertOk();
        $this->assertSame('doing', $t->fresh()->status);
        $this->actingAs($owner)->post('/agen/design/jalankan')->assertRedirect();
        $this->assertSame('qc', $t->fresh()->status); // agen berhenti di Review
    }

    public function test_tim_only_sees_ruang_tim(): void
    {
        $tim = User::where('email', 'dio@suspendcy.test')->first();
        $this->actingAs($tim)->get('/keuangan')->assertRedirect(route('tim.room'));
        $this->actingAs($tim)->get('/ruang-tim/tugas')->assertOk()->assertSee('QC internal');
        $other = Task::where('assignee_member_id', '!=', $tim->team_member_id)->first();
        $this->actingAs($tim)->patch("/ruang-tim/tugas/{$other->id}", ['status' => 'doing'])->assertForbidden();
    }
}
