m = argument0

with m
{
    prev_anim = current_anim;
    
    if state = "on_planet" && self_moving = true
        {
        current_anim = "run"
        }
    else if state = "on_planet"
        {
        current_anim = "stand"
        }
    else if state = "jumping"
        {
        current_anim = "jump";
        }
    else if state = "in_space"
        {
          current_anim = "drop"   
        }
        
    if digging = true 
        {
           current_anim = "digging";
        }
        
    if temp_anim_active = true
        {
            current_anim = "temp";
        }
        
   
}