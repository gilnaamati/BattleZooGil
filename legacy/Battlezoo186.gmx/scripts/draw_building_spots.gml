with argument0
{
    var mark_angle = 0;
    var p_radius = size/2;
    
    repeat (max_building)
    {
        var b_x = x + lengthdir_x(p_radius,mark_angle);
        var b_y = y + lengthdir_y(p_radius,mark_angle);
        mark_angle += building_arc;
        draw_circle(b_x,b_y,5,false);

    }
    draw_text(x,y,circ);
}           
            
            
       