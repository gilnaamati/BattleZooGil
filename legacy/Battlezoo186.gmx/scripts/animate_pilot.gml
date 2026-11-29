m = argument0

with m
{
    if team = 1
        {
        
        if current_anim = "run"
            {
            draw_sprite_ext(spr_bunny_run,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            }
              
        else if current_anim = "stand"
            {
            draw_sprite_ext(spr_bunny_stand,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            }
            
        else if current_anim = "jump"
            {
                if prev_anim != "jump"
                {
                    frame = 0;
                }
             
            draw_sprite_ext(spr_bunny_jumping,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            }
            
        else if current_anim = "drop"
            {
                if prev_anim != "drop"
                {
                    frame = 0;
                }
                     
            draw_sprite_ext(spr_bunny_drop,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            }
        else if current_anim = "digging"
            {
               if prev_anim != "digging"
                {
                    frame = 0;
                }
                     
            draw_sprite_ext(spr_bunny_dig,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            
            }
        
            
        frame += 0.5;
    
        }
        
        if team = 2
        {
       if current_anim = "run"
            {
            draw_sprite_ext(spr_bunny_run_red,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            }
              
        else if current_anim = "stand"
            {
            draw_sprite_ext(spr_bunny_stand_red,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            }
            
        else if current_anim = "jump"
            {
                if prev_anim != "jump"
                {
                    frame = 0;
                }
             
            draw_sprite_ext(spr_bunny_jumping_red,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            }
            
        else if current_anim = "drop"
            {
                if prev_anim != "drop"
                {
                    frame = 0;
                }
                     
            draw_sprite_ext(spr_bunny_drop_red,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            }
        else if current_anim = "digging"
            {
               if prev_anim != "digging"
                {
                    frame = 0;
                }
                     
            draw_sprite_ext(spr_bunny_dig,floor(frame),x,y,image_xscale/PILOT_SCALE,1,image_angle,c_white,1);
            
            }
        
            
        frame += 0.5;
    
        }
        
}