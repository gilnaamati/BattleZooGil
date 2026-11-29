m = argument0

with m
{
    is_replay = false;
    has_pull = false; 
    structure_radius = 40
    
    prod_factor = 1;
    active = true;
    dig_ball_frame = 0;
    dig_frame = 0;
    temp_anim_active = false;
    frame = 0;
    prev_anim = "idle";
    current_anim = "idle";
    //name = "structure";
    rally_angle = random(360);
    frame = 0;
    type = "";
    pilot_is_in = false;
    my_pilot = self.id;
    anim = "build"
    
    if is_gun = true
    {
        gun_dir = direction;
        my_gun_sprite = spr_gun_mount;
        alarm[6] = fire_rate;
        tar = -1;
        alarm[11] = HIT_TEST_INTERVAL;
        shoot = false;
    }
    
    if build_unit != "0"
    {
        alarm[5] = floor(build_rate/10);
    }
        
    hp = t_hp;
    
}