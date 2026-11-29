var actor = argument0
var r_data_map = global.replay_player.replay_data_map;
var r_data = ds_map_find_value(r_data_map,actor.data_index);

with actor
{
    jump_pressed = false;
    shoot_pressed = false;
    left_pressed = false;
    right_pressed = false;
    up_pressed = false;
    down_pressed = false;

    if is_undefined(r_data) = false
    {
    //trace(r_data);
    //trace ("u:" + string(up) + " d:" + string(down) + " l:" +string(left) + " r:" + string(right) + " j:" + string(jump));
    
           
    
        if string_pos("u",r_data) != 0
        {
            if up = true
            {
                up = false
            }
            else
            {
                up = true;
                up_pressed = true;
            }
        }
        
        if string_pos("d",r_data) != 0
        {
            if down = true
            {
                down = false
            }
            else
            {
                down = true;
                //trace ("down_pressed = true");
                down_pressed = true;
            }
        }
        
        if string_pos("l",r_data) != 0
        {
            if left = true
            {
                left = false
            }
            else
            {
                left = true;
                left_pressed = true;
            }
        }
        
        if string_pos("r",r_data) != 0
        {
            if right = true
            {
                right = false
            }
            else
            {
                right = true;
                right_pressed = true;
            }
        }
        
        if string_pos("j",r_data) != 0
        {
            if jump = true
            {
                jump = false
            }
            else
            {
                jump = true;
                jump_pressed = true;
            }
        }
        
        if string_pos("f",r_data) != 0
        {
            if shoot = true
            {
                shoot = false
                
            }
            else
            {
                shoot = true;
                shoot_pressed = true;
            }
        }
        
        if string_pos(">",r_data) != 0
        {
               //instance_destroy();
        }
        //trace ("u:" + string(up) + " d:" + string(down) + " l:" +string(left) + " r:" + string(right) + " j:" + string(jump));
    }
}